import { DEFAULT_SYSTEM_ROLES, Role, type PermissionKey } from '../models/Role.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/helpers.js';
import { recordAuditEvent } from './auditService.js';

export async function ensureDefaultRoles(): Promise<void> {
  for (const def of DEFAULT_SYSTEM_ROLES) {
    const existing = await Role.findOne({ name: def.name });
    if (!existing) {
      await Role.create(def);
    }
  }
}

export async function listRolesWithCounts() {
  const [roles, counts] = await Promise.all([
    Role.find().sort({ isSystemRole: -1, name: 1 }),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: '$roleId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return roles.map((r) => ({
    ...r.toJSON(),
    userCount: countMap.get(r._id.toString()) || 0,
  }));
}

export async function createCustomRole(
  payload: { name: string; description: string; permissions: PermissionKey[] },
  actorId: string,
) {
  const existing = await Role.findOne({ name: new RegExp(`^${payload.name.trim()}$`, 'i') });
  if (existing) {
    throw new AppError('A role with this name already exists', 409, 'DUPLICATE_ROLE');
  }

  const role = await Role.create({
    name: payload.name.trim(),
    description: payload.description.trim(),
    permissions: Array.from(new Set(payload.permissions)),
    isSystemRole: false,
  });

  await recordAuditEvent({
    actorId,
    action: 'ROLE_CREATED',
    targetType: 'Role',
    targetId: role._id.toString(),
    outcome: 'success',
    safeMetadata: { name: role.name, permissions: role.permissions },
  });

  return role;
}

export async function updateRole(
  id: string,
  payload: { name?: string; description?: string; permissions?: PermissionKey[] },
  actorId: string,
) {
  const role = await Role.findById(id);
  if (!role) {
    throw new AppError('Role not found', 404, 'NOT_FOUND');
  }

  if (role.name === 'Super Admin') {
    throw new AppError(
      'Super Admin role permissions cannot be modified.',
      403,
      'SYSTEM_ROLE_PROTECTED',
    );
  }

  if (role.isSystemRole && payload.name && payload.name.trim() !== role.name) {
    throw new AppError('System role names cannot be renamed.', 403, 'SYSTEM_ROLE_PROTECTED');
  }

  if (payload.name && !role.isSystemRole) role.name = payload.name.trim();
  if (payload.description !== undefined) role.description = payload.description.trim();
  if (payload.permissions !== undefined) role.permissions = Array.from(new Set(payload.permissions));

  await role.save();

  await recordAuditEvent({
    actorId,
    action: 'PERMISSION_CHANGED',
    targetType: 'Role',
    targetId: role._id.toString(),
    outcome: 'success',
    safeMetadata: { name: role.name, permissionCount: role.permissions.length },
  });

  return role;
}

export async function deleteCustomRole(id: string, actorId: string): Promise<void> {
  const role = await Role.findById(id);
  if (!role) {
    throw new AppError('Role not found', 404, 'NOT_FOUND');
  }
  if (role.isSystemRole) {
    throw new AppError('Built-in system roles cannot be deleted.', 403, 'SYSTEM_ROLE_PROTECTED');
  }

  const assignedCount = await User.countDocuments({ roleId: role._id, deletedAt: null });
  if (assignedCount > 0) {
    throw new AppError(
      `Cannot delete role: ${assignedCount} active user(s) are currently assigned to it.`,
      409,
      'ROLE_IN_USE',
    );
  }

  await Role.deleteOne({ _id: role._id });

  await recordAuditEvent({
    actorId,
    action: 'ROLE_DELETED',
    targetType: 'Role',
    targetId: id,
    outcome: 'success',
    safeMetadata: { name: role.name },
  });
}
