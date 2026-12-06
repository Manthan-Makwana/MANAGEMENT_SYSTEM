import { Router } from 'express';
import multer from 'multer';
import * as authCtrl from '../controllers/authController.js';
import * as userCtrl from '../controllers/userController.js';
import * as roleCtrl from '../controllers/roleController.js';
import * as groupCtrl from '../controllers/groupController.js';
import * as sysCtrl from '../controllers/systemController.js';
import { authenticate, requireAnyPermission, requireCsrf, requirePermission } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import {
  bulkIdsSchema,
  bulkStatusSchema,
  changePasswordSchema,
  createUserSchema,
  forgotPasswordSchema,
  groupCreateSchema,
  groupMembersSchema,
  groupUpdateSchema,
  importCommitSchema,
  loginSchema,
  profileUpdateSchema,
  resetPasswordSchema,
  roleCreateSchema,
  roleUpdateSchema,
  systemSettingsSchema,
  updateUserSchema,
} from '../validators/schemas.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// System Health
router.get('/health', sysCtrl.health);

// Authentication
router.post('/auth/login', authRateLimiter, validateBody(loginSchema), authCtrl.login);
router.post('/auth/refresh', requireCsrf, authCtrl.refresh);
router.post('/auth/logout', requireCsrf, authCtrl.logout);
router.get('/auth/me', authenticate(['bearer', 'basic']), authCtrl.me);
router.post(
  '/auth/change-password',
  authenticate(['bearer']),
  validateBody(changePasswordSchema),
  authCtrl.changePassword,
);
router.post(
  '/auth/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  authCtrl.forgotPassword,
);
router.post(
  '/auth/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  authCtrl.resetPassword,
);

// Users (supports both HTTP Basic Auth and Bearer JWT)
router.get(
  '/users/export',
  authenticate(['bearer', 'basic']),
  requirePermission('users.export'),
  userCtrl.exportFile,
);
router.post(
  '/users/bulk/status',
  authenticate(['bearer', 'basic']),
  requirePermission('users.update'),
  validateBody(bulkStatusSchema),
  userCtrl.bulkStatus,
);
router.post(
  '/users/bulk/delete',
  authenticate(['bearer', 'basic']),
  requirePermission('users.delete'),
  validateBody(bulkIdsSchema),
  userCtrl.bulkDelete,
);
router.get(
  '/users',
  authenticate(['bearer', 'basic']),
  requirePermission('users.read'),
  userCtrl.list,
);
router.post(
  '/users',
  authenticate(['bearer', 'basic']),
  requirePermission('users.create'),
  validateBody(createUserSchema),
  userCtrl.create,
);
router.get(
  '/users/:id',
  authenticate(['bearer', 'basic']),
  requirePermission('users.read'),
  userCtrl.getOne,
);
router.put(
  '/users/:id',
  authenticate(['bearer', 'basic']),
  requirePermission('users.update'),
  validateBody(updateUserSchema),
  userCtrl.update,
);
router.patch(
  '/users/:id',
  authenticate(['bearer', 'basic']),
  requirePermission('users.update'),
  validateBody(updateUserSchema),
  userCtrl.update,
);
router.delete(
  '/users/:id',
  authenticate(['bearer', 'basic']),
  requirePermission('users.delete'),
  userCtrl.remove,
);

// Roles & Permissions
router.get(
  '/roles',
  authenticate(['bearer', 'basic']),
  requirePermission('roles.read'),
  roleCtrl.list,
);
router.get(
  '/roles/:id',
  authenticate(['bearer', 'basic']),
  requirePermission('roles.read'),
  roleCtrl.getOne,
);
router.post(
  '/roles',
  authenticate(['bearer']),
  requirePermission('roles.manage'),
  validateBody(roleCreateSchema),
  roleCtrl.create,
);
router.patch(
  '/roles/:id',
  authenticate(['bearer']),
  requirePermission('roles.manage'),
  validateBody(roleUpdateSchema),
  roleCtrl.update,
);
router.delete(
  '/roles/:id',
  authenticate(['bearer']),
  requirePermission('roles.manage'),
  roleCtrl.remove,
);

// User Groups
router.get('/groups', authenticate(['bearer']), requirePermission('groups.read'), groupCtrl.list);
router.get(
  '/groups/:id',
  authenticate(['bearer']),
  requirePermission('groups.read'),
  groupCtrl.getOne,
);
router.post(
  '/groups',
  authenticate(['bearer']),
  requirePermission('groups.manage'),
  validateBody(groupCreateSchema),
  groupCtrl.create,
);
router.patch(
  '/groups/:id',
  authenticate(['bearer']),
  requirePermission('groups.manage'),
  validateBody(groupUpdateSchema),
  groupCtrl.update,
);
router.post(
  '/groups/:id/members',
  authenticate(['bearer']),
  requirePermission('groups.manage'),
  validateBody(groupMembersSchema),
  groupCtrl.addMembers,
);
router.delete(
  '/groups/:id/members/:userId',
  authenticate(['bearer']),
  requirePermission('groups.manage'),
  groupCtrl.removeMember,
);
router.delete(
  '/groups/:id',
  authenticate(['bearer']),
  requirePermission('groups.manage'),
  groupCtrl.remove,
);

// Analytics
router.get(
  '/analytics/dashboard',
  authenticate(['bearer']),
  requirePermission('analytics.read'),
  sysCtrl.dashboardAnalytics,
);
router.get(
  '/analytics/reports',
  authenticate(['bearer']),
  requirePermission('analytics.read'),
  sysCtrl.reportsAnalytics,
);

// Audit Logs & Security Center
router.get(
  '/audit-logs',
  authenticate(['bearer']),
  requirePermission('audit.read'),
  sysCtrl.listAuditLogs,
);
router.get(
  '/security/summary',
  authenticate(['bearer']),
  requirePermission('audit.read'),
  sysCtrl.securitySummary,
);
router.post(
  '/security/unlock/:id',
  authenticate(['bearer']),
  requirePermission('users.update'),
  sysCtrl.unlockUserAccount,
);

// Sessions
router.get('/sessions', authenticate(['bearer']), sysCtrl.listSessions);
router.delete('/sessions/others', authenticate(['bearer']), sysCtrl.revokeOtherSessions);
router.delete('/sessions/all', authenticate(['bearer']), sysCtrl.revokeAllMySessions);
router.delete('/sessions/:id', authenticate(['bearer']), sysCtrl.revokeSession);

// Notifications
router.get('/notifications', authenticate(['bearer']), sysCtrl.listNotifications);
router.patch('/notifications/read-all', authenticate(['bearer']), sysCtrl.markAllNotificationsRead);
router.patch('/notifications/:id/read', authenticate(['bearer']), sysCtrl.markNotificationRead);

// Recycle Bin
router.get(
  '/trash',
  authenticate(['bearer']),
  requirePermission('users.restore'),
  sysCtrl.listTrash,
);
router.post(
  '/trash/bulk-restore',
  authenticate(['bearer']),
  requirePermission('users.restore'),
  validateBody(bulkIdsSchema),
  sysCtrl.bulkRestoreTrash,
);
router.post(
  '/trash/:id/restore',
  authenticate(['bearer']),
  requirePermission('users.restore'),
  sysCtrl.restoreTrashUser,
);
router.delete(
  '/trash/:id/permanent',
  authenticate(['bearer']),
  requirePermission('users.delete'),
  sysCtrl.purgeTrashUser,
);

// Import & Export
router.get(
  '/import-export/template',
  authenticate(['bearer']),
  requireAnyPermission(['users.create', 'users.export']),
  sysCtrl.downloadImportTemplate,
);
router.post(
  '/import-export/validate',
  authenticate(['bearer']),
  requirePermission('users.create'),
  upload.single('file'),
  sysCtrl.validateImport,
);
router.post(
  '/import-export/commit',
  authenticate(['bearer']),
  requirePermission('users.create'),
  validateBody(importCommitSchema),
  sysCtrl.commitImport,
);

// Settings & Profile
router.get(
  '/settings/system',
  authenticate(['bearer']),
  requirePermission('settings.manage'),
  sysCtrl.getSystemSettingsHandler,
);
router.patch(
  '/settings/system',
  authenticate(['bearer']),
  requirePermission('settings.manage'),
  validateBody(systemSettingsSchema),
  sysCtrl.updateSystemSettingsHandler,
);
router.patch(
  '/settings/profile',
  authenticate(['bearer']),
  validateBody(profileUpdateSchema),
  sysCtrl.updateMyProfileHandler,
);

// Global Command Search
router.get('/search', authenticate(['bearer']), sysCtrl.globalSearch);

export default router;
