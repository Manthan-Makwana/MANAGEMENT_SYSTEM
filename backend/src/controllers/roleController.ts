import type { NextFunction, Request, Response } from 'express';
import { Role } from '../models/Role.js';
import {
  createCustomRole,
  deleteCustomRole,
  listRolesWithCounts,
  updateRole,
} from '../services/roleService.js';
import { AppError } from '../utils/helpers.js';

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const roles = await listRolesWithCounts();
    res.status(200).json({ success: true, data: roles });
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
    res.status(200).json({ success: true, data: role });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const role = await createCustomRole(req.body, req.auth!.user._id.toString());
    res.status(201).json({ success: true, data: role });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const role = await updateRole(String(req.params.id), req.body, req.auth!.user._id.toString());
    res.status(200).json({ success: true, data: role });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await deleteCustomRole(String(req.params.id), req.auth!.user._id.toString());
    res.status(200).json({ success: true, message: 'Role deleted', data: null });
  } catch (err) {
    next(err);
  }
}
