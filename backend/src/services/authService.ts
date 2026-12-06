import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import type { PermissionKey } from '../models/Role.js';
import {
  AppError,
  generateRandomToken,
  parseDurationMs,
  parseUserAgent,
  sha256,
} from '../utils/helpers.js';
import { recordAuditEvent } from './auditService.js';
import { notifyAdministrators } from './notificationService.js';
import { assertPasswordPolicy, getSystemSettings } from './settingsService.js';

function signAccessToken(userId: string, sessionId: string): string {
  return jwt.sign({ sub: userId, sid: sessionId, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_EXPIRY as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(userId: string, sessionId: string, nonce: string): string {
  return jwt.sign(
    { sub: userId, sid: sessionId, nonce, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.REFRESH_TOKEN_EXPIRY as jwt.SignOptions['expiresIn'] },
  );
}

export async function loginWithCredentials(params: {
  identifier: string;
  password: string;
  userAgent?: string;
  ip?: string;
}) {
  const normalized = params.identifier.trim().toLowerCase();
  const settings = await getSystemSettings();

  const user = await User.findOne({
    $or: [{ email: normalized }, { username: normalized }],
    deletedAt: null,
  })
    .select('+passwordHash')
    .populate('roleId');

  if (!user) {
    await recordAuditEvent({
      action: 'LOGIN_FAILURE',
      targetType: 'Auth',
      outcome: 'failure',
      safeMetadata: { identifier: normalized, reason: 'user_not_found' },
    });
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'Suspended') {
    await recordAuditEvent({
      actorId: user._id.toString(),
      action: 'LOGIN_FAILURE',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'failure',
      safeMetadata: { reason: 'account_suspended' },
    });
    throw new AppError('Account is suspended. Contact an administrator.', 403, 'ACCOUNT_SUSPENDED');
  }

  if (user.status === 'Pending') {
    throw new AppError(
      'Account activation is pending. Complete password setup before signing in.',
      403,
      'ACCOUNT_PENDING',
    );
  }

  if (user.status === 'Inactive') {
    throw new AppError('Account is inactive. Contact an administrator.', 403, 'ACCOUNT_INACTIVE');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await recordAuditEvent({
      actorId: user._id.toString(),
      action: 'LOGIN_FAILURE',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'failure',
      safeMetadata: { reason: 'account_locked' },
    });
    throw new AppError(
      'Account is temporarily locked due to repeated failed login attempts.',
      403,
      'ACCOUNT_LOCKED',
    );
  }

  if (user.status === 'Locked' && (!user.lockedUntil || user.lockedUntil <= new Date())) {
    user.status = 'Active';
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
  }

  const passwordValid = await bcrypt.compare(params.password, user.passwordHash);
  if (!passwordValid) {
    user.failedLoginAttempts += 1;

    if (user.failedLoginAttempts >= settings.maxFailedLoginAttempts) {
      user.status = 'Locked';
      user.lockedUntil = new Date(Date.now() + settings.lockoutDurationMinutes * 60_000);

      await notifyAdministrators({
        type: 'security',
        title: 'Account Temporarily Locked',
        message: `${user.email} was locked for ${settings.lockoutDurationMinutes} minutes after ${user.failedLoginAttempts} failed login attempts.`,
      });
    }

    await user.save();

    await recordAuditEvent({
      actorId: user._id.toString(),
      action: 'LOGIN_FAILURE',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'failure',
      safeMetadata: { failedAttempts: user.failedLoginAttempts },
    });

    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const refreshMs = parseDurationMs(env.REFRESH_TOKEN_EXPIRY, 7 * 86_400_000);
  const expiresAt = new Date(Date.now() + refreshMs);
  const nonce = generateRandomToken(16);
  const parsedDevice = parseUserAgent(params.userAgent);

  const session = new Session({
    userId: user._id,
    tokenHash: sha256(nonce),
    deviceMetadata: {
      ...parsedDevice,
      ip: params.ip || '',
    },
    lastActiveAt: new Date(),
    expiresAt,
  });

  const refreshToken = signRefreshToken(user._id.toString(), session._id.toString(), nonce);
  session.tokenHash = sha256(refreshToken);
  await session.save();

  const accessToken = signAccessToken(user._id.toString(), session._id.toString());
  const role = user.roleId as unknown as { permissions?: PermissionKey[] } | null;

  await recordAuditEvent({
    actorId: user._id.toString(),
    action: 'LOGIN_SUCCESS',
    targetType: 'Session',
    targetId: session._id.toString(),
    outcome: 'success',
    safeMetadata: { browser: parsedDevice.browser, os: parsedDevice.os },
  });

  return {
    accessToken,
    refreshToken,
    refreshMaxAgeMs: refreshMs,
    user: user.toJSON(),
    permissions: role?.permissions || [],
  };
}

export async function rotateRefreshToken(refreshToken: string) {
  if (!refreshToken) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
  }

  let payload: { sub: string; sid: string; type: string };
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as {
      sub: string;
      sid: string;
      type: string;
    };
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
  }

  if (payload.type !== 'refresh' || !payload.sub || !payload.sid) {
    throw new AppError('Invalid refresh token payload', 401, 'REFRESH_INVALID');
  }

  const incomingHash = sha256(refreshToken);
  const session = await Session.findById(payload.sid).select('+tokenHash');

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw new AppError('Session has expired or been revoked', 401, 'SESSION_REVOKED');
  }

  if (session.tokenHash !== incomingHash) {
    // Possible refresh token reuse — revoke session for safety
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Refresh token reuse detected. Session revoked.', 401, 'SESSION_COMPROMISED');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.deletedAt || user.status !== 'Active') {
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Account unavailable', 401, 'UNAUTHORIZED');
  }

  const refreshMs = parseDurationMs(env.REFRESH_TOKEN_EXPIRY, 7 * 86_400_000);
  const newNonce = generateRandomToken(16);
  const newRefreshToken = signRefreshToken(user._id.toString(), session._id.toString(), newNonce);

  session.tokenHash = sha256(newRefreshToken);
  session.lastActiveAt = new Date();
  session.expiresAt = new Date(Date.now() + refreshMs);
  await session.save();

  const accessToken = signAccessToken(user._id.toString(), session._id.toString());

  return {
    accessToken,
    refreshToken: newRefreshToken,
    refreshMaxAgeMs: refreshMs,
  };
}

export async function logoutSession(refreshToken?: string, actorId?: string): Promise<void> {
  if (refreshToken) {
    const hash = sha256(refreshToken);
    const session = await Session.findOne({ tokenHash: hash });
    if (session && !session.revokedAt) {
      session.revokedAt = new Date();
      await session.save();
      await recordAuditEvent({
        actorId: actorId || session.userId.toString(),
        action: 'LOGOUT',
        targetType: 'Session',
        targetId: session._id.toString(),
        outcome: 'success',
      });
    }
  }
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.deletedAt) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  await assertPasswordPolicy(newPassword);
  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
  await user.save();

  await recordAuditEvent({
    actorId: userId,
    action: 'PASSWORD_CHANGED',
    targetType: 'User',
    targetId: userId,
    outcome: 'success',
  });
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const settings = await getSystemSettings();
  if (!settings.allowSelfPasswordReset) {
    throw new AppError('Self-service password reset is disabled by administrator policy.', 403);
  }

  const normalized = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalized, deletedAt: null });
  if (!user) {
    return {};
  }

  const rawToken = generateRandomToken(24);
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: sha256(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60_000),
  });

  await recordAuditEvent({
    actorId: user._id.toString(),
    action: 'PASSWORD_RESET_REQUESTED',
    targetType: 'User',
    targetId: user._id.toString(),
    outcome: 'success',
  });

  // Expose token in response ONLY in non-production when SMTP is not configured
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  if (env.NODE_ENV !== 'production' && !hasSmtp) {
    return { resetToken: rawToken };
  }
  return {};
}

export async function completePasswordReset(token: string, newPassword: string): Promise<void> {
  const tokenDoc = await PasswordResetToken.findOne({
    tokenHash: sha256(token),
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!tokenDoc) {
    throw new AppError('Invalid or expired password reset token', 400, 'INVALID_RESET_TOKEN');
  }

  await assertPasswordPolicy(newPassword);

  const user = await User.findById(tokenDoc.userId).select('+passwordHash');
  if (!user || user.deletedAt) {
    throw new AppError('Account unavailable', 404, 'NOT_FOUND');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
  if (user.status === 'Pending' || user.status === 'Locked') {
    user.status = 'Active';
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
  }
  await user.save();

  tokenDoc.usedAt = new Date();
  await tokenDoc.save();

  await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  await recordAuditEvent({
    actorId: user._id.toString(),
    action: 'PASSWORD_RESET_COMPLETED',
    targetType: 'User',
    targetId: user._id.toString(),
    outcome: 'success',
  });
}
