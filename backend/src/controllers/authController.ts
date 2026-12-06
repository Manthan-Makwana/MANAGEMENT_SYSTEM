import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  changeUserPassword,
  completePasswordReset,
  loginWithCredentials,
  logoutSession,
  requestPasswordReset,
  rotateRefreshToken,
} from '../services/authService.js';
import { generateRandomToken } from '../utils/helpers.js';

function setAuthCookies(res: Response, refreshToken: string, maxAgeMs: number): void {
  const csrfToken = generateRandomToken(24);
  res.cookie('usernex_refresh', refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: maxAgeMs,
    path: '/api/v1/auth',
  });
  res.cookie('usernex_csrf', csrfToken, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: maxAgeMs,
    path: '/',
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('usernex_refresh', { path: '/api/v1/auth' });
  res.clearCookie('usernex_csrf', { path: '/' });
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await loginWithCredentials({
      identifier: req.body.identifier,
      password: req.body.password,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });

    setAuthCookies(res, result.refreshToken, result.refreshMaxAgeMs);

    res.status(200).json({
      success: true,
      message: 'Authenticated successfully',
      data: {
        accessToken: result.accessToken,
        user: result.user,
        permissions: result.permissions,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.usernex_refresh || req.body?.refreshToken;
    const rotated = await rotateRefreshToken(token);
    setAuthCookies(res, rotated.refreshToken, rotated.refreshMaxAgeMs);

    res.status(200).json({
      success: true,
      data: {
        accessToken: rotated.accessToken,
      },
    });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.usernex_refresh;
    await logoutSession(token, req.auth?.user._id.toString());
    clearAuthCookies(res);
    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response): Promise<void> {
  res.status(200).json({
    success: true,
    data: {
      user: req.auth!.user.toJSON(),
      permissions: req.auth!.permissions,
    },
  });
}

export async function changePassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await changeUserPassword(
      req.auth!.user._id.toString(),
      req.body.currentPassword,
      req.body.newPassword,
    );
    res.status(200).json({
      success: true,
      message: 'Password updated successfully',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await requestPasswordReset(req.body.email);
    res.status(200).json({
      success: true,
      message: 'If an active account matches that email, a reset token has been generated.',
      data: {
        message: 'Reset instructions processed',
        ...(result.resetToken ? { resetToken: result.resetToken } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await completePasswordReset(req.body.token, req.body.newPassword);
    res.status(200).json({
      success: true,
      message: 'Password reset completed',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}
