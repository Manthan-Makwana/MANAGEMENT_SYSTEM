import type { NextFunction, Request, Response } from 'express';
import {
  addGroupMembers,
  createGroup,
  deleteGroup,
  getGroupDetail,
  listGroups,
  removeGroupMember,
  updateGroup,
} from '../services/groupService.js';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const groups = await listGroups(req.query.search as string | undefined);
    res.status(200).json({ success: true, data: groups });
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const detail = await getGroupDetail(String(req.params.id));
    res.status(200).json({ success: true, data: detail });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const group = await createGroup(req.body, req.auth!.user._id.toString());
    res.status(201).json({ success: true, data: group });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const group = await updateGroup(String(req.params.id), req.body, req.auth!.user._id.toString());
    res.status(200).json({ success: true, data: group });
  } catch (err) {
    next(err);
  }
}

export async function addMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const group = await addGroupMembers(
      String(req.params.id),
      req.body.userIds,
      req.auth!.user._id.toString(),
    );
    res.status(200).json({ success: true, data: group });
  } catch (err) {
    next(err);
  }
}

export async function removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await removeGroupMember(
      String(req.params.id),
      String(req.params.userId),
      req.auth!.user._id.toString(),
    );
    res.status(200).json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await deleteGroup(String(req.params.id), req.auth!.user._id.toString());
    res.status(200).json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
}
