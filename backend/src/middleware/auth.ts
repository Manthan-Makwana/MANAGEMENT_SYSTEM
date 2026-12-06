import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, type IUser } from '../models/User.js';
import type { PermissionKey } from '../models/Role.js';
import { AppError } from '../utils/helpers.js';

export interface AuthContext {
  user: IUser;
  roleName: string;
  permissions: PermissionKey[];
  scheme: 'bearer' | 'basic';
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

interface JwtAccessPayload {
  sub: string;
  sid?: string;
  type: 'access';
}

async function resolveAuthUser(userId: string): Promise<{
  user: IUser;
  roleName: string;
  permissions: PermissionKey[];
}> {
  const user = await User.findById(userId).populate('roleId');
  if (!user || user.deletedAt || user.status === 'Deleted') {
    throw new AppError('Authentication invalid or account removed', 401, 'UNAUTHORIZED');
  }
  if (user.status === 'Suspended') {
    throw new AppError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
  }
  if (user.status === 'Locked' || (user.lockedUntil && user.lockedUntil > new Date())) {
    throw new AppError('Account is temporarily locked', 403, 'ACCOUNT_LOCKED');
  }
  const role = user.roleId as unknown as {
    name?: string;
    permissions?: PermissionKey[];
  } | null;

  return {
    user,
    roleName: role?.name || 'User',
    permissions: role?.permissions || [],
  };
}

async function verifyBearerHeader(authHeader: string): Promise<AuthContext> {
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Access token is required', 401, 'UNAUTHORIZED');
  }

  let payload: JwtAccessPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtAccessPayload;
  } catch {
    throw new AppError('Invalid or expired access token', 401, 'TOKEN_EXPIRED');
  }

  if (payload.type !== 'access' || !payload.sub) {
    throw new AppError('Invalid token type', 401, 'UNAUTHORIZED');
  }

  const resolved = await resolveAuthUser(payload.sub);
  return {
    ...resolved,
    scheme: 'bearer',
    sessionId: payload.sid,
  };
}

async function verifyBasicHeader(authHeader: string): Promise<AuthContext> {
  const encoded = authHeader.slice(6).trim();
  if (!encoded) {
    throw new AppError('Basic authentication credentials are required', 401, 'BASIC_AUTH_REQUIRED');
  }

  let decoded = '';
  try {
    decoded = Buffer.from(encoded, 'base64').toString('utf8');
  } catch {
    throw new AppError('Malformed Basic authentication header', 401, 'INVALID_BASIC_HEADER');
  }

  const colonIdx = decoded.indexOf(':');
  if (colonIdx <= 0) {
    throw new AppError('Invalid Basic authentication credentials format', 401, 'INVALID_BASIC_HEADER');
  }

  const identifier = decoded.slice(0, colonIdx).trim().toLowerCase();
  const password = decoded.slice(colonIdx + 1);

  if (!identifier || !password) {
    throw new AppError('Username/email and password are required', 401, 'UNAUTHORIZED');
  }

  const user = await User.findOne({
    $or: [{ email: identifier }, { username: identifier }],
    deletedAt: null,
  })
    .select('+passwordHash')
    .populate('roleId');

  if (!user) {
    throw new AppError('Invalid Basic authentication credentials', 401, 'UNAUTHORIZED');
  }

  if (user.status === 'Suspended') {
    throw new AppError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
  }
  if (user.status === 'Locked' || (user.lockedUntil && user.lockedUntil > new Date())) {
    throw new AppError('Account is temporarily locked', 403, 'ACCOUNT_LOCKED');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid Basic authentication credentials', 401, 'UNAUTHORIZED');
  }

  const role = user.roleId as unknown as {
    name?: string;
    permissions?: PermissionKey[];
  } | null;

  return {
    user,
    roleName: role?.name || 'User',
    permissions: role?.permissions || [],
    scheme: 'basic',
  };
}

export function authenticate(allowedSchemes: ('bearer' | 'basic')[] = ['bearer']) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader) {
        if (allowedSchemes.includes('basic')) {
          res.setHeader('WWW-Authenticate', 'Basic realm="UserNex API"');
        }
        throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
      }

      if (authHeader.startsWith('Bearer ') && allowedSchemes.includes('bearer')) {
        req.auth = await verifyBearerHeader(authHeader);
        next();
        return;
      }

      if (authHeader.startsWith('Basic ') && allowedSchemes.includes('basic')) {
        req.auth = await verifyBasicHeader(authHeader);
        next();
        return;
      }

      if (allowedSchemes.includes('basic')) {
        res.setHeader('WWW-Authenticate', 'Basic realm="UserNex API"');
      }
      throw new AppError('Unsupported or missing authentication scheme', 401, 'UNAUTHORIZED');
    } catch (err) {
      next(err);
    }
  };
}

export function requirePermission(permission: PermissionKey) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!req.auth.permissions.includes(permission)) {
      next(
        new AppError(
          `Forbidden: missing required permission "${permission}"`,
          403,
          'FORBIDDEN',
        ),
      );
      return;
    }
    next();
  };
}

export function requireAnyPermission(permissions: PermissionKey[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!permissions.some((p) => req.auth!.permissions.includes(p))) {
      next(new AppError('Forbidden: insufficient permissions', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.usernex_csrf;
  const headerToken = req.headers['x-csrf-token'];
  const requestedWith = req.headers['x-requested-with'];

  // Enforce double-submit CSRF token when a CSRF cookie is present, or require custom header
  if (cookieToken && headerToken !== cookieToken) {
    next(new AppError('Invalid or missing CSRF token', 403, 'CSRF_INVALID'));
    return;
  }
  if (!cookieToken && !requestedWith) {
    next(new AppError('Missing anti-CSRF request header', 403, 'CSRF_INVALID'));
    return;
  }
  next();
}
