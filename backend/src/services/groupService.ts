import { Group } from '../models/Group.js';
import { User } from '../models/User.js';
import { AppError, escapeRegex } from '../utils/helpers.js';
import { recordAuditEvent } from './auditService.js';

export async function listGroups(search?: string) {
  const filter: Record<string, unknown> = {};
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: rx }, { description: rx }];
  }

  const [groups, memberCounts] = await Promise.all([
    Group.find(filter).populate('createdBy', 'firstName lastName email').sort({ name: 1 }),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null } },
      { $unwind: '$groupIds' },
      { $group: { _id: '$groupIds', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(memberCounts.map((m) => [String(m._id), m.count]));
  return groups.map((g) => ({
    ...g.toJSON(),
    memberCount: countMap.get(g._id.toString()) || 0,
  }));
}

export async function getGroupDetail(id: string) {
  const group = await Group.findById(id).populate('createdBy', 'firstName lastName email');
  if (!group) {
    throw new AppError('Group not found', 404, 'NOT_FOUND');
  }

  const members = await User.find({ groupIds: group._id, deletedAt: null })
    .populate('roleId', 'name')
    .sort({ firstName: 1 });

  return { group, members };
}

export async function createGroup(
  payload: { name: string; description: string; memberIds?: string[] },
  actorId: string,
) {
  const group = await Group.create({
    name: payload.name.trim(),
    description: payload.description.trim(),
    createdBy: actorId,
  });

  if (payload.memberIds && payload.memberIds.length > 0) {
    await User.updateMany(
      { _id: { $in: payload.memberIds }, deletedAt: null },
      { $addToSet: { groupIds: group._id } },
    );
  }

  await recordAuditEvent({
    actorId,
    action: 'GROUP_CREATED',
    targetType: 'Group',
    targetId: group._id.toString(),
    outcome: 'success',
    safeMetadata: { name: group.name },
  });

  return group;
}

export async function updateGroup(
  id: string,
  payload: { name?: string; description?: string },
  actorId: string,
) {
  const group = await Group.findById(id);
  if (!group) throw new AppError('Group not found', 404, 'NOT_FOUND');

  if (payload.name !== undefined) group.name = payload.name.trim();
  if (payload.description !== undefined) group.description = payload.description.trim();
  await group.save();

  await recordAuditEvent({
    actorId,
    action: 'GROUP_UPDATED',
    targetType: 'Group',
    targetId: group._id.toString(),
    outcome: 'success',
  });

  return group;
}

export async function addGroupMembers(groupId: string, userIds: string[], actorId: string) {
  const group = await Group.findById(groupId);
  if (!group) throw new AppError('Group not found', 404, 'NOT_FOUND');

  await User.updateMany(
    { _id: { $in: userIds }, deletedAt: null },
    { $addToSet: { groupIds: group._id } },
  );

  await recordAuditEvent({
    actorId,
    action: 'GROUP_MEMBERS_ADDED',
    targetType: 'Group',
    targetId: groupId,
    outcome: 'success',
    safeMetadata: { addedCount: userIds.length },
  });

  return group;
}

export async function removeGroupMember(groupId: string, userId: string, actorId: string) {
  const group = await Group.findById(groupId);
  if (!group) throw new AppError('Group not found', 404, 'NOT_FOUND');

  await User.updateOne({ _id: userId }, { $pull: { groupIds: group._id } });

  await recordAuditEvent({
    actorId,
    action: 'GROUP_MEMBER_REMOVED',
    targetType: 'Group',
    targetId: groupId,
    outcome: 'success',
    safeMetadata: { removedUserId: userId },
  });
}

export async function deleteGroup(id: string, actorId: string) {
  const group = await Group.findById(id);
  if (!group) throw new AppError('Group not found', 404, 'NOT_FOUND');

  await User.updateMany({ groupIds: group._id }, { $pull: { groupIds: group._id } });
  await Group.deleteOne({ _id: group._id });

  await recordAuditEvent({
    actorId,
    action: 'GROUP_DELETED',
    targetType: 'Group',
    targetId: id,
    outcome: 'success',
    safeMetadata: { name: group.name },
  });
}
