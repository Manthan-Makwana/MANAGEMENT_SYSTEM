import crypto from 'crypto';
import bcrypt from 'bcrypt';
import ExcelJS from 'exceljs';
import { env } from '../config/env.js';
import { User, type AccountStatus, type IUser } from '../models/User.js';
import { Role, type PermissionKey } from '../models/Role.js';
import { Session } from '../models/Session.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  AppError,
  escapeRegex,
  generateRandomToken,
  sanitizeSpreadsheetCell,
} from '../utils/helpers.js';
import { recordAuditEvent } from './auditService.js';
import { notifyAdministrators } from './notificationService.js';
import { assertPasswordPolicy } from './settingsService.js';

export async function generateUniqueUserId(): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const candidate = `UNX-${suffix}`;
    const exists = await User.exists({ userId: candidate });
    if (!exists) return candidate;
  }
  return `UNX-${Date.now().toString(36).toUpperCase()}`;
}

async function ensureNotLastSuperAdmin(targetUser: IUser, nextRoleId?: string, nextStatus?: AccountStatus) {
  if (!targetUser.roleId) return;
  const currentRole = await Role.findById(targetUser.roleId);
  if (!currentRole || currentRole.name !== 'Super Admin') return;

  const demotingRole = nextRoleId && nextRoleId !== targetUser.roleId.toString();
  const disablingStatus =
    nextStatus && ['Suspended', 'Locked', 'Inactive', 'Deleted'].includes(nextStatus);

  if (!demotingRole && !disablingStatus) return;

  const otherActiveSuperAdmins = await User.countDocuments({
    _id: { $ne: targetUser._id },
    roleId: currentRole._id,
    status: 'Active',
    deletedAt: null,
  });

  if (otherActiveSuperAdmins === 0) {
    throw new AppError(
      'Operation blocked: cannot remove, demote, or disable the final active Super Admin.',
      403,
      'LAST_SUPER_ADMIN_PROTECTED',
    );
  }
}

export async function listUsers(query: {
  page?: number;
  limit?: number;
  search?: string;
  roleId?: string;
  status?: string;
  department?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: string;
}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { deletedAt: null };

  if (query.search && query.search.trim()) {
    const rx = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [
      { firstName: rx },
      { lastName: rx },
      { email: rx },
      { username: rx },
      { userId: rx },
      { department: rx },
    ];
  }

  if (query.roleId) filter.roleId = query.roleId;
  if (query.status) filter.status = query.status;
  if (query.department) filter.department = new RegExp(escapeRegex(query.department.trim()), 'i');

  if (query.dateFrom || query.dateTo) {
    const createdAt: Record<string, Date> = {};
    if (query.dateFrom) createdAt.$gte = new Date(query.dateFrom);
    if (query.dateTo) {
      const end = new Date(query.dateTo);
      end.setHours(23, 59, 59, 999);
      createdAt.$lte = end;
    }
    filter.createdAt = createdAt;
  }

  const allowedSortFields = new Set(['createdAt', 'firstName', 'lastName', 'email', 'status', 'lastLoginAt']);
  const sortField = allowedSortFields.has(query.sortBy || '') ? query.sortBy! : 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('roleId', 'name isSystemRole')
      .populate('groupIds', 'name')
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    users,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUserDetail(id: string) {
  const user = await User.findOne({ _id: id, deletedAt: null })
    .populate('roleId')
    .populate('groupIds', 'name description');

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const role = user.roleId as unknown as { permissions?: PermissionKey[] } | null;

  const [sessions, recentActivity] = await Promise.all([
    Session.find({ userId: user._id, revokedAt: null, expiresAt: { $gt: new Date() } }).sort({
      lastActiveAt: -1,
    }),
    AuditLog.find({
      $or: [{ targetId: user._id.toString() }, { actorId: user._id }],
    })
      .sort({ createdAt: -1 })
      .limit(15),
  ]);

  return {
    user,
    permissions: role?.permissions || [],
    sessions,
    recentActivity,
  };
}

export async function createUser(
  payload: {
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    phone?: string;
    password?: string;
    sendInvite?: boolean;
    roleId: string;
    department?: string;
    status?: AccountStatus;
    avatar?: string;
    groupIds?: string[];
  },
  actor: { userId: string; roleName: string },
) {
  const role = await Role.findById(payload.roleId);
  if (!role) {
    throw new AppError('Selected role does not exist', 400, 'INVALID_ROLE');
  }

  if (role.name === 'Super Admin' && actor.roleName !== 'Super Admin') {
    throw new AppError(
      'Privilege escalation prevented: only a Super Admin can assign the Super Admin role.',
      403,
      'PRIVILEGE_ESCALATION_BLOCKED',
    );
  }

  const email = payload.email.trim().toLowerCase();
  const username = payload.username.trim().toLowerCase();

  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    throw new AppError(
      existing.email === email
        ? 'An account with this email address already exists'
        : 'An account with this username already exists',
      409,
      'DUPLICATE_USER',
    );
  }

  let passwordHash: string;
  let initialStatus: AccountStatus = payload.status || 'Active';

  if (payload.sendInvite) {
    // Store an unguessable random password hash; account remains Pending until reset/activation
    passwordHash = await bcrypt.hash(generateRandomToken(24), env.BCRYPT_ROUNDS);
    initialStatus = 'Pending';
  } else {
    if (!payload.password) {
      throw new AppError('Password is required unless invitation workflow is selected', 422);
    }
    await assertPasswordPolicy(payload.password);
    passwordHash = await bcrypt.hash(payload.password, env.BCRYPT_ROUNDS);
  }

  const userId = await generateUniqueUserId();
  const created = await User.create({
    userId,
    firstName: payload.firstName.trim(),
    lastName: payload.lastName.trim(),
    email,
    username,
    phone: payload.phone || '',
    passwordHash,
    roleId: role._id,
    groupIds: payload.groupIds || [],
    department: payload.department || '',
    status: initialStatus,
    avatar: payload.avatar || '',
  });

  await recordAuditEvent({
    actorId: actor.userId,
    action: 'USER_CREATED',
    targetType: 'User',
    targetId: created._id.toString(),
    outcome: 'success',
    safeMetadata: { targetEmail: created.email, role: role.name, status: created.status },
  });

  await notifyAdministrators({
    type: 'registration',
    title: 'New User Provisioned',
    message: `${created.firstName} ${created.lastName} (${created.email}) was created with role ${role.name}.`,
  });

  return User.findById(created._id).populate('roleId', 'name isSystemRole');
}

export async function updateUser(
  id: string,
  payload: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    phone: string;
    roleId: string;
    department: string;
    status: AccountStatus;
    avatar: string;
    groupIds: string[];
  }>,
  actor: { userId: string; roleName: string },
) {
  const user = await User.findOne({ _id: id, deletedAt: null });
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const currentRoleId = user.roleId ? user.roleId.toString() : '';

  if (payload.roleId && payload.roleId !== currentRoleId) {
    const newRole = await Role.findById(payload.roleId);
    if (!newRole) {
      throw new AppError('Target role does not exist', 400, 'INVALID_ROLE');
    }
    if (newRole.name === 'Super Admin' && actor.roleName !== 'Super Admin') {
      throw new AppError(
        'Privilege escalation prevented: only a Super Admin can assign the Super Admin role.',
        403,
        'PRIVILEGE_ESCALATION_BLOCKED',
      );
    }
  }

  await ensureNotLastSuperAdmin(user, payload.roleId, payload.status);

  const prevRoleId = currentRoleId;
  const prevStatus = user.status;

  if (!user.userId) user.userId = await generateUniqueUserId();
  if (payload.firstName !== undefined) user.firstName = payload.firstName.trim();
  if (payload.lastName !== undefined) user.lastName = payload.lastName.trim();
  if (payload.email !== undefined) user.email = payload.email.trim().toLowerCase();
  if (payload.username !== undefined) user.username = payload.username.trim().toLowerCase();
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.department !== undefined) user.department = payload.department;
  if (payload.avatar !== undefined) user.avatar = payload.avatar;
  if (payload.groupIds !== undefined) user.groupIds = payload.groupIds as never;
  if (payload.roleId !== undefined) user.roleId = payload.roleId as never;
  if (payload.status !== undefined) {
    user.status = payload.status;
    if (payload.status === 'Active') {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
    }
  }

  await user.save({ validateModifiedOnly: true });

  if (payload.status === 'Suspended' || payload.status === 'Locked') {
    await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }

  if (payload.roleId && payload.roleId !== prevRoleId) {
    await recordAuditEvent({
      actorId: actor.userId,
      action: 'ROLE_CHANGED',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'success',
      safeMetadata: { previousRoleId: prevRoleId, newRoleId: payload.roleId },
    });
    await notifyAdministrators({
      type: 'role_change',
      title: 'User Role Updated',
      message: `Role assignment changed for ${user.email}.`,
    });
  }

  if (payload.status && payload.status !== prevStatus && payload.status === 'Suspended') {
    await recordAuditEvent({
      actorId: actor.userId,
      action: 'ACCOUNT_SUSPENDED',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'success',
    });
    await notifyAdministrators({
      type: 'suspension',
      title: 'Account Suspended',
      message: `${user.email} was suspended by an administrator.`,
    });
  } else {
    await recordAuditEvent({
      actorId: actor.userId,
      action: 'USER_UPDATED',
      targetType: 'User',
      targetId: user._id.toString(),
      outcome: 'success',
    });
  }

  return User.findById(user._id)
    .populate('roleId', 'name isSystemRole')
    .populate('groupIds', 'name');
}

export async function softDeleteUser(id: string, actorId: string) {
  const user = await User.findOne({ _id: id, deletedAt: null });
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }
  if (user._id.toString() === actorId) {
    throw new AppError('You cannot delete your own active administrator account', 400, 'SELF_DELETE_BLOCKED');
  }

  await ensureNotLastSuperAdmin(user, undefined, 'Deleted');

  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        deletedAt: new Date(),
        deletedBy: actorId,
        status: 'Deleted',
      },
    },
  );

  await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });

  await recordAuditEvent({
    actorId,
    action: 'USER_DELETED',
    targetType: 'User',
    targetId: user._id.toString(),
    outcome: 'success',
    safeMetadata: { email: user.email },
  });
}

export async function bulkUpdateStatus(
  ids: string[],
  status: AccountStatus,
  actorId: string,
) {
  let modifiedCount = 0;
  for (const id of ids) {
    const user = await User.findOne({ _id: id, deletedAt: null });
    if (!user) continue;
    try {
      await ensureNotLastSuperAdmin(user, undefined, status);
    } catch {
      continue;
    }
    const updates: Record<string, unknown> = { status };
    if (status === 'Active') {
      updates.failedLoginAttempts = 0;
      updates.lockedUntil = null;
    }
    await User.updateOne({ _id: user._id }, { $set: updates });
    if (status === 'Suspended' || status === 'Locked') {
      await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    }
    modifiedCount += 1;
  }

  await recordAuditEvent({
    actorId,
    action: 'USER_UPDATED',
    targetType: 'User',
    outcome: 'success',
    safeMetadata: { bulkStatus: status, count: modifiedCount },
  });

  return { modifiedCount };
}

export async function bulkSoftDelete(ids: string[], actorId: string) {
  let modifiedCount = 0;
  for (const id of ids) {
    if (id === actorId) continue;
    const user = await User.findOne({ _id: id, deletedAt: null });
    if (!user) continue;
    try {
      await ensureNotLastSuperAdmin(user, undefined, 'Deleted');
    } catch {
      continue;
    }
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          deletedAt: new Date(),
          deletedBy: actorId,
          status: 'Deleted',
        },
      },
    );
    await Session.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    modifiedCount += 1;
  }

  await recordAuditEvent({
    actorId,
    action: 'USER_DELETED',
    targetType: 'User',
    outcome: 'success',
    safeMetadata: { bulkDeleteCount: modifiedCount },
  });

  return { modifiedCount };
}

export async function exportUsersWorkbook(
  format: 'csv' | 'xlsx',
  query: Record<string, string | undefined>,
): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
  const { users } = await listUsers({
    ...query,
    page: 1,
    limit: 5000,
  });

  const headers = [
    'User ID',
    'First Name',
    'Last Name',
    'Username',
    'Email',
    'Phone',
    'Role',
    'Department',
    'Status',
    'Date Joined',
    'Last Active',
  ];

  const rows = users.map((u) => {
    const roleName =
      u.roleId && typeof u.roleId === 'object' && 'name' in u.roleId
        ? String((u.roleId as { name: string }).name)
        : 'Unassigned';

    return [
      sanitizeSpreadsheetCell(u.userId),
      sanitizeSpreadsheetCell(u.firstName),
      sanitizeSpreadsheetCell(u.lastName),
      sanitizeSpreadsheetCell(u.username),
      sanitizeSpreadsheetCell(u.email),
      sanitizeSpreadsheetCell(u.phone || ''),
      sanitizeSpreadsheetCell(roleName),
      sanitizeSpreadsheetCell(u.department || ''),
      sanitizeSpreadsheetCell(u.status),
      u.createdAt ? new Date(u.createdAt).toISOString() : '',
      u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : 'Never',
    ];
  });

  if (format === 'csv') {
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join(
      '\r\n',
    );
    return {
      buffer: Buffer.from(csv, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      filename: `usernex-users-${new Date().toISOString().slice(0, 10)}.csv`,
    };
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('UserNex Users');
  sheet.addRow(headers);
  rows.forEach((row) => sheet.addRow(row));
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: `usernex-users-${new Date().toISOString().slice(0, 10)}.xlsx`,
  };
}
