import { Notification, type NotificationType } from '../models/Notification.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { logger } from '../config/logger.js';

export async function notifyAdministrators(params: {
  type: NotificationType;
  title: string;
  message: string;
}): Promise<void> {
  try {
    const adminRoles = await Role.find({
      name: { $in: ['Super Admin', 'Admin'] },
    }).select('_id');

    const roleIds = adminRoles.map((r) => r._id);
    if (roleIds.length === 0) return;

    const admins = await User.find({
      roleId: { $in: roleIds },
      deletedAt: null,
      status: 'Active',
    }).select('_id preferences');

    if (admins.length === 0) return;

    const docs = admins
      .filter((admin) => {
        const prefs = admin.preferences?.notifications;
        if (!prefs) return true;
        if (params.type === 'security') return prefs.securityAlerts !== false;
        if (params.type === 'role_change') return prefs.roleChanges !== false;
        if (params.type === 'system') return prefs.systemUpdates !== false;
        return prefs.userEvents !== false;
      })
      .map((admin) => ({
        recipientId: admin._id,
        type: params.type,
        title: params.title,
        message: params.message,
      }));

    if (docs.length > 0) {
      await Notification.insertMany(docs);
    }
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'Failed to dispatch admin notification');
  }
}

export async function notifyUser(params: {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
}): Promise<void> {
  try {
    await Notification.create({
      recipientId: params.recipientId,
      type: params.type,
      title: params.title,
      message: params.message,
    });
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'Failed to create user notification');
  }
}
