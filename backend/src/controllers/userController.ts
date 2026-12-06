import type { NextFunction, Request, Response } from 'express';
import {
  bulkSoftDelete,
  bulkUpdateStatus,
  createUser,
  exportUsersWorkbook,
  getUserDetail,
  listUsers,
  softDeleteUser,
  updateUser,
} from '../services/userService.js';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listUsers({
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 10,
      search: req.query.search as string | undefined,
      roleId: req.query.roleId as string | undefined,
      status: req.query.status as string | undefined,
      department: req.query.department as string | undefined,
      dateFrom: req.query.dateFrom as string | undefined,
      dateTo: req.query.dateTo as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
      sortOrder: req.query.sortOrder as string | undefined,
    });
    res.status(200).json({
      success: true,
      data: result.users,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const detail = await getUserDetail(String(req.params.id));
    res.status(200).json({
      success: true,
      data: detail,
    });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await createUser(req.body, {
      userId: req.auth!.user._id.toString(),
      roleName: req.auth!.roleName,
    });
    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await updateUser(String(req.params.id), req.body, {
      userId: req.auth!.user._id.toString(),
      roleName: req.auth!.roleName,
    });
    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await softDeleteUser(String(req.params.id), req.auth!.user._id.toString());
    res.status(200).json({
      success: true,
      message: 'User moved to Recycle Bin',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

export async function bulkStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await bulkUpdateStatus(
      req.body.ids,
      req.body.status,
      req.auth!.user._id.toString(),
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function bulkDelete(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await bulkSoftDelete(req.body.ids, req.auth!.user._id.toString());
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function exportFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
    const result = await exportUsersWorkbook(format, {
      search: req.query.search as string | undefined,
      roleId: req.query.roleId as string | undefined,
      status: req.query.status as string | undefined,
      department: req.query.department as string | undefined,
      dateFrom: req.query.dateFrom as string | undefined,
      dateTo: req.query.dateTo as string | undefined,
    });

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.status(200).send(result.buffer);
  } catch (err) {
    next(err);
  }
}
