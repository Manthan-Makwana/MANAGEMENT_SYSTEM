import { z } from 'zod';
import { ALL_PERMISSIONS } from '../models/Role.js';

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Valid reset token is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const createUserSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  email: z.string().trim().email('Valid email is required'),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(32)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Invalid username characters'),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8).max(128).optional(),
  sendInvite: z.boolean().optional().default(false),
  roleId: z.string().min(1, 'Role ID is required'),
  department: z.string().trim().max(80).optional().default(''),
  status: z.enum(['Active', 'Inactive', 'Pending', 'Suspended', 'Locked']).optional(),
  avatar: z.string().trim().url().optional().or(z.literal('')),
  groupIds: z.array(z.string()).optional().default([]),
});

export const updateUserSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  email: z.string().trim().email().optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9._-]+$/)
    .optional(),
  phone: z.string().trim().max(30).optional(),
  roleId: z.string().min(1).optional(),
  department: z.string().trim().max(80).optional(),
  status: z.enum(['Active', 'Inactive', 'Pending', 'Suspended', 'Locked']).optional(),
  avatar: z.string().trim().url().optional().or(z.literal('')),
  groupIds: z.array(z.string()).optional(),
});

export const bulkStatusSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  status: z.enum(['Active', 'Inactive', 'Pending', 'Suspended', 'Locked']),
});

export const bulkIdsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
});

export const roleCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(280).optional().default(''),
  permissions: z.array(z.enum(ALL_PERMISSIONS)).default([]),
});

export const roleUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(280).optional(),
  permissions: z.array(z.enum(ALL_PERMISSIONS)).optional(),
});

export const groupCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
  memberIds: z.array(z.string()).optional().default([]),
});

export const groupUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
});

export const groupMembersSchema = z.object({
  userIds: z.array(z.string().min(1)).min(1),
});

export const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  phone: z.string().trim().max(30).optional(),
  department: z.string().trim().max(80).optional(),
  avatar: z.string().trim().url().optional().or(z.literal('')),
  preferences: z
    .object({
      theme: z.enum(['dark', 'light', 'system']).optional(),
      notifications: z
        .object({
          securityAlerts: z.boolean().optional(),
          userEvents: z.boolean().optional(),
          roleChanges: z.boolean().optional(),
          systemUpdates: z.boolean().optional(),
        })
        .optional(),
      defaultPageSize: z.number().int().min(5).max(100).optional(),
    })
    .optional(),
});

export const systemSettingsSchema = z.object({
  retentionDays: z.number().int().min(1).max(365).optional(),
  autoPurgeEnabled: z.boolean().optional(),
  maxFailedLoginAttempts: z.number().int().min(3).max(20).optional(),
  lockoutDurationMinutes: z.number().int().min(1).max(1440).optional(),
  passwordMinLength: z.number().int().min(8).max(64).optional(),
  requireUppercase: z.boolean().optional(),
  requireNumber: z.boolean().optional(),
  requireSpecialChar: z.boolean().optional(),
  sessionIdleTimeoutMinutes: z.number().int().min(5).max(1440).optional(),
  defaultPaginationSize: z.number().int().min(5).max(100).optional(),
  allowSelfPasswordReset: z.boolean().optional(),
});

export const importCommitSchema = z.object({
  rows: z
    .array(
      z.object({
        firstName: z.string().trim().min(1).max(60),
        lastName: z.string().trim().min(1).max(60),
        email: z.string().trim().email(),
        username: z.string().trim().min(3).max(32),
        department: z.string().trim().max(80).optional().default(''),
        roleName: z.string().trim().optional().default('User'),
      }),
    )
    .min(1),
});
