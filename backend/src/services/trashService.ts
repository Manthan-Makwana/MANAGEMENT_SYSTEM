import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { AppError, escapeRegex } from '../utils/helpers.js';
import { recordAuditEvent } from './auditService.js';
import { notifyAdministrators } from './notificationService.js';
import { getSystemSettings } from './settingsService.js';
import { logger } from '../config/logger.js';

export async function listDeletedUsers(search?: string) {
  const settings = await getSystemSettings();
  const filter: Record<string, unknown> = {
    deletedAt: { $ne: null },
  };

  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { username: rx }, { userId: rx }];
  }

  const users = await User.find(filter)
    .populate('roleId', 'name')
    .sort({ deletedAt: -1 })
    .limit(200);

  return {
    users,
    retentionDays: settings.retentionDays,
  };
}

export async function restoreDeletedUser(id: string, actorId: string) {
  const deletedUser = await User.findOne({ _id: id, deletedAt: { $ne: null } });
  if (!deletedUser) {
    throw new AppError('Deleted user record not found', 404, 'NOT_FOUND');
  }

  const conflictOr: Record<string, unknown>[] = [{ email: deletedUser.email }];
  if (deletedUser.username) {
    conflictOr.push({ username: deletedUser.username });
  }

  const conflict = await User.findOne({
    _id: { $ne: deletedUser._id },
    deletedAt: null,
    $or: conflictOr,
  });

  if (conflict) {
    throw new AppError(
      conflict.email === deletedUser.email
        ? `Cannot restore: active account already uses email ${deletedUser.email}`
        : `Cannot restore: active account already uses username ${deletedUser.username}`,
      409,
      'RESTORE_CONFLICT',
    );
  }

  await User.updateOne(
    { _id: deletedUser._id },
    {
      $set: {
        deletedAt: null,
        deletedBy: null,
        status: 'Active',
      },
    },
  );

  await recordAuditEvent({
    actorId,
    action: 'USER_RESTORED',
    targetType: 'User',
    targetId: deletedUser._id.toString(),
    outcome: 'success',
    safeMetadata: { email: deletedUser.email },
  });

  const displayName = [deletedUser.firstName, deletedUser.lastName].filter(Boolean).join(' ') || deletedUser.email;
  await notifyAdministrators({
    type: 'restoration',
    title: 'User Account Restored',
    message: `${displayName} (${deletedUser.email}) was restored from Recycle Bin.`,
  });

  return User.findById(deletedUser._id).populate('roleId', 'name');
}

export async function bulkRestoreUsers(ids: string[], actorId: string) {
  let restoredCount = 0;
  const conflicts: { id: string; reason: string }[] = [];

  for (const id of ids) {
    try {
      await restoreDeletedUser(id, actorId);
      restoredCount += 1;
    } catch (err) {
      conflicts.push({ id, reason: (err as Error).message });
    }
  }

  return { restoredCount, conflicts };
}

export async function permanentlyDeleteUser(id: string, actorId: string): Promise<void> {
  const deletedUser = await User.findOne({ _id: id, deletedAt: { $ne: null } });
  if (!deletedUser) {
    throw new AppError('Deleted user record not found in Recycle Bin', 404, 'NOT_FOUND');
  }

  const email = deletedUser.email;
  await Session.deleteMany({ userId: deletedUser._id });
  await User.deleteOne({ _id: deletedUser._id });

  await recordAuditEvent({
    actorId,
    action: 'USER_PURGED',
    targetType: 'User',
    targetId: id,
    outcome: 'success',
    safeMetadata: { email },
  });
}

export async function purgeExpiredDeletedUsers(): Promise<number> {
  const settings = await getSystemSettings();
  if (!settings.autoPurgeEnabled) return 0;

  const cutoff = new Date(Date.now() - settings.retentionDays * 86_400_000);
  const expired = await User.find({
    deletedAt: { $ne: null, $lte: cutoff },
  }).select('_id email');

  if (expired.length === 0) return 0;

  const ids = expired.map((u) => u._id);
  await Session.deleteMany({ userId: { $in: ids } });
  const result = await User.deleteMany({ _id: { $in: ids } });

  logger.info({ purgedCount: result.deletedCount }, 'Recycle Bin retention cleanup executed');
  return result.deletedCount || 0;
}
