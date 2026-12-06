import type { NextFunction, Request, Response } from 'express';
import { isDatabaseConnected } from '../config/database.js';
import { AuditLog } from '../models/AuditLog.js';
import { Group } from '../models/Group.js';
import { Notification } from '../models/Notification.js';
import { Role } from '../models/Role.js';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import {
  getAnalyticsReport,
  getDashboardSummary,
  getSecuritySummary,
} from '../services/analyticsService.js';
import { recordAuditEvent } from '../services/auditService.js';
import {
  commitImportRows,
  generateImportTemplate,
  validateImportFile,
} from '../services/importService.js';
import { getSystemSettings } from '../services/settingsService.js';
import {
  bulkRestoreUsers,
  listDeletedUsers,
  permanentlyDeleteUser,
  restoreDeletedUser,
} from '../services/trashService.js';
import { AppError, escapeRegex } from '../utils/helpers.js';

export function health(_req: Request, res: Response): void {
  const dbOk = isDatabaseConnected();
  res.status(dbOk ? 200 : 503).json({
    success: dbOk,
    data: {
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

export async function dashboardAnalytics(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const range =
      req.query.range === '7d' || req.query.range === '90d' ? req.query.range : '30d';
    const data = await getDashboardSummary(range);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function reportsAnalytics(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query.range;
    const range = q === '7d' || q === '90d' || q === '1y' ? q : '30d';
    const data = await getAnalyticsReport(range);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};
    if (req.query.action) filter.action = req.query.action;
    if (req.query.outcome) filter.outcome = req.query.outcome;
    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ eventId: rx }, { action: rx }, { targetType: rx }, { targetId: rx }];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'firstName lastName email userId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: logs,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listSessions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const scope = req.query.scope === 'all' ? 'all' : 'mine';
    if (scope === 'all' && !req.auth!.permissions.includes('sessions.manage')) {
      throw new AppError('Forbidden: missing sessions.manage permission', 403, 'FORBIDDEN');
    }

    const filter: Record<string, unknown> = {
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    };
    if (scope === 'mine') {
      filter.userId = req.auth!.user._id;
    }

    const sessions = await Session.find(filter)
      .populate('userId', 'firstName lastName email')
      .sort({ lastActiveAt: -1 })
      .limit(100);

    const formatted = sessions.map((s) => ({
      ...s.toJSON(),
      isCurrent: req.auth!.sessionId === s._id.toString(),
    }));

    res.status(200).json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
}

export async function revokeSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) throw new AppError('Session not found', 404, 'NOT_FOUND');

    const isOwner = session.userId.toString() === req.auth!.user._id.toString();
    if (!isOwner && !req.auth!.permissions.includes('sessions.manage')) {
      throw new AppError('Forbidden: cannot revoke another user session', 403, 'FORBIDDEN');
    }

    session.revokedAt = new Date();
    await session.save();

    await recordAuditEvent({
      actorId: req.auth!.user._id.toString(),
      action: 'SESSION_REVOKED',
      targetType: 'Session',
      targetId: session._id.toString(),
      outcome: 'success',
    });

    res.status(200).json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
}

export async function revokeOtherSessions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filter: Record<string, unknown> = {
      userId: req.auth!.user._id,
      revokedAt: null,
    };
    if (req.auth!.sessionId) {
      filter._id = { $ne: req.auth!.sessionId };
    }
    const result = await Session.updateMany(filter, { $set: { revokedAt: new Date() } });

    await recordAuditEvent({
      actorId: req.auth!.user._id.toString(),
      action: 'SESSION_REVOKED',
      targetType: 'Session',
      outcome: 'success',
      safeMetadata: { scope: 'others', revokedCount: result.modifiedCount },
    });

    res.status(200).json({ success: true, data: { revokedCount: result.modifiedCount } });
  } catch (err) {
    next(err);
  }
}

export async function revokeAllMySessions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await Session.updateMany(
      { userId: req.auth!.user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );

    await recordAuditEvent({
      actorId: req.auth!.user._id.toString(),
      action: 'SESSION_REVOKED',
      targetType: 'Session',
      outcome: 'success',
      safeMetadata: { scope: 'all', revokedCount: result.modifiedCount },
    });

    res.clearCookie('usernex_refresh', { path: '/api/v1/auth' });
    res.status(200).json({ success: true, data: { revokedCount: result.modifiedCount } });
  } catch (err) {
    next(err);
  }
}

export async function securitySummary(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getSecuritySummary();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function unlockUserAccount(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await User.findOne({ _id: req.params.id, deletedAt: null });
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

    user.status = 'Active';
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    await recordAuditEvent({
      actorId: req.auth!.user._id.toString(),
      action: 'ACCOUNT_UNLOCKED',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'success',
    });

    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function listNotifications(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filter: Record<string, unknown> = { recipientId: req.auth!.user._id };
    if (req.query.filter === 'unread') filter.readAt = null;
    if (req.query.type) filter.type = req.query.type;

    const [items, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(100),
      Notification.countDocuments({ recipientId: req.auth!.user._id, readAt: null }),
    ]);

    res.status(200).json({ success: true, data: { items, unreadCount } });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.auth!.user._id },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!notif) throw new AppError('Notification not found', 404, 'NOT_FOUND');
    res.status(200).json({ success: true, data: notif });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await Notification.updateMany(
      { recipientId: req.auth!.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.status(200).json({ success: true, data: { modifiedCount: result.modifiedCount } });
  } catch (err) {
    next(err);
  }
}

export async function listTrash(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await listDeletedUsers(req.query.search as string | undefined);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function restoreTrashUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await restoreDeletedUser(String(req.params.id), req.auth!.user._id.toString());
    res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function bulkRestoreTrash(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await bulkRestoreUsers(req.body.ids, req.auth!.user._id.toString());
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function purgeTrashUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await permanentlyDeleteUser(String(req.params.id), req.auth!.user._id.toString());
    res.status(200).json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
}

export async function getSystemSettingsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const settings = await getSystemSettings();
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

export async function updateSystemSettingsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const settings = await getSystemSettings();
    Object.assign(settings, req.body);
    await settings.save();

    await recordAuditEvent({
      actorId: req.auth!.user._id.toString(),
      action: 'SETTINGS_UPDATED',
      targetType: 'SystemSettings',
      outcome: 'success',
    });

    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

export async function updateMyProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = req.auth!.user;
    if (req.body.firstName !== undefined) user.firstName = req.body.firstName.trim();
    if (req.body.lastName !== undefined) user.lastName = req.body.lastName.trim();
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.department !== undefined) user.department = req.body.department;
    if (req.body.avatar !== undefined) user.avatar = req.body.avatar;
    if (req.body.preferences !== undefined) {
      user.preferences = {
        ...user.preferences,
        ...req.body.preferences,
      };
    }
    await user.save();

    res.status(200).json({ success: true, data: user.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function downloadImportTemplate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
    const result = await generateImportTemplate(format);
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.status(200).send(result.buffer);
  } catch (err) {
    next(err);
  }
}

export async function validateImport(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) throw new AppError('Spreadsheet file is required', 400);
    const result = await validateImportFile(req.file);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function commitImport(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await commitImportRows(req.body.rows, req.auth!.user._id.toString());
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function globalSearch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.status(200).json({ success: true, data: { users: [], roles: [], groups: [] } });
      return;
    }

    const rx = new RegExp(escapeRegex(q), 'i');
    const perms = req.auth!.permissions;

    const [users, roles, groups] = await Promise.all([
      perms.includes('users.read')
        ? User.find({
            deletedAt: null,
            $or: [{ firstName: rx }, { lastName: rx }, { email: rx }, { username: rx }, { userId: rx }],
          })
            .select('firstName lastName email username userId avatar status')
            .limit(6)
        : Promise.resolve([]),
      perms.includes('roles.read')
        ? Role.find({ name: rx }).select('name description').limit(4)
        : Promise.resolve([]),
      perms.includes('groups.read')
        ? Group.find({ name: rx }).select('name description').limit(4)
        : Promise.resolve([]),
    ]);

    res.status(200).json({ success: true, data: { users, roles, groups } });
  } catch (err) {
    next(err);
  }
}
