import { apiDownloadBlob, apiRequest } from './apiClient';
import type {
  AccountStatus,
  AnalyticsReport,
  AuditLog,
  DashboardSummary,
  Group,
  NotificationItem,
  PermissionKey,
  Role,
  SecuritySummary,
  SessionRecord,
  SystemSettings,
  User,
} from '@/types';

export interface AuthSessionPayload {
  accessToken: string;
  user: User;
  permissions: PermissionKey[];
}

export interface UsersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  roleId?: string;
  status?: AccountStatus | '';
  department?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateUserPayload {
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
}

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  email?: string;
  username?: string;
  phone?: string;
  roleId?: string;
  department?: string;
  status?: AccountStatus;
  avatar?: string;
  groupIds?: string[];
}

export interface ImportValidationResult {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  rows: {
    rowNumber: number;
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    department?: string;
    roleName?: string;
    status: 'valid' | 'invalid' | 'duplicate';
    errors: string[];
  }[];
}

export const authApi = {
  login: (identifier: string, password: string) =>
    apiRequest<AuthSessionPayload>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
      skipAuthRefresh: true,
    }),
  refresh: () =>
    apiRequest<{ accessToken: string }>('/auth/refresh', {
      method: 'POST',
      skipAuthRefresh: true,
    }),
  logout: () => apiRequest<null>('/auth/logout', { method: 'POST' }),
  me: (signal?: AbortSignal) =>
    apiRequest<{ user: User; permissions: PermissionKey[] }>('/auth/me', { signal }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<null>('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
  forgotPassword: (email: string) =>
    apiRequest<{ resetToken?: string; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuthRefresh: true,
    }),
  resetPassword: (token: string, newPassword: string) =>
    apiRequest<null>('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
      skipAuthRefresh: true,
    }),
};

export const usersApi = {
  list: (params: UsersQueryParams, signal?: AbortSignal) =>
    apiRequest<User[]>('/users', { params: params as Record<string, string | number>, signal }),
  getById: (id: string, signal?: AbortSignal) =>
    apiRequest<{
      user: User;
      permissions: PermissionKey[];
      sessions: SessionRecord[];
      recentActivity: AuditLog[];
    }>(`/users/${id}`, { signal }),
  create: (payload: CreateUserPayload) =>
    apiRequest<User>('/users', { method: 'POST', body: payload }),
  update: (id: string, payload: UpdateUserPayload) =>
    apiRequest<User>(`/users/${id}`, { method: 'PATCH', body: payload }),
  remove: (id: string) => apiRequest<null>(`/users/${id}`, { method: 'DELETE' }),
  bulkStatus: (ids: string[], status: AccountStatus) =>
    apiRequest<{ modifiedCount: number }>('/users/bulk/status', {
      method: 'POST',
      body: { ids, status },
    }),
  bulkDelete: (ids: string[]) =>
    apiRequest<{ modifiedCount: number }>('/users/bulk/delete', {
      method: 'POST',
      body: { ids },
    }),
  exportFile: (format: 'csv' | 'xlsx', params?: UsersQueryParams) =>
    apiDownloadBlob('/users/export', {
      format,
      ...(params as Record<string, string | number | undefined>),
    }),
};

export const trashApi = {
  list: (params: { page?: number; limit?: number; search?: string }, signal?: AbortSignal) =>
    apiRequest<{ users: User[]; retentionDays: number }>('/trash', { params, signal }),
  restore: (id: string) => apiRequest<User>(`/trash/${id}/restore`, { method: 'POST' }),
  bulkRestore: (ids: string[]) =>
    apiRequest<{ restoredCount: number; conflicts: { id: string; reason: string }[] }>(
      '/trash/bulk-restore',
      { method: 'POST', body: { ids } },
    ),
  permanentDelete: (id: string) =>
    apiRequest<null>(`/trash/${id}/permanent`, { method: 'DELETE' }),
};

export const rolesApi = {
  list: (signal?: AbortSignal) => apiRequest<Role[]>('/roles', { signal }),
  getById: (id: string, signal?: AbortSignal) => apiRequest<Role>(`/roles/${id}`, { signal }),
  create: (payload: { name: string; description: string; permissions: PermissionKey[] }) =>
    apiRequest<Role>('/roles', { method: 'POST', body: payload }),
  update: (
    id: string,
    payload: { name?: string; description?: string; permissions?: PermissionKey[] },
  ) => apiRequest<Role>(`/roles/${id}`, { method: 'PATCH', body: payload }),
  remove: (id: string) => apiRequest<null>(`/roles/${id}`, { method: 'DELETE' }),
};

export const groupsApi = {
  list: (params?: { search?: string }, signal?: AbortSignal) =>
    apiRequest<Group[]>('/groups', { params, signal }),
  getById: (id: string, signal?: AbortSignal) =>
    apiRequest<{ group: Group; members: User[] }>(`/groups/${id}`, { signal }),
  create: (payload: { name: string; description: string; memberIds?: string[] }) =>
    apiRequest<Group>('/groups', { method: 'POST', body: payload }),
  update: (id: string, payload: { name?: string; description?: string }) =>
    apiRequest<Group>(`/groups/${id}`, { method: 'PATCH', body: payload }),
  addMembers: (id: string, userIds: string[]) =>
    apiRequest<Group>(`/groups/${id}/members`, { method: 'POST', body: { userIds } }),
  removeMember: (id: string, userId: string) =>
    apiRequest<null>(`/groups/${id}/members/${userId}`, { method: 'DELETE' }),
  remove: (id: string) => apiRequest<null>(`/groups/${id}`, { method: 'DELETE' }),
};

export const analyticsApi = {
  dashboard: (range: '7d' | '30d' | '90d', signal?: AbortSignal) =>
    apiRequest<DashboardSummary>('/analytics/dashboard', { params: { range }, signal }),
  reports: (range: '7d' | '30d' | '90d' | '1y', signal?: AbortSignal) =>
    apiRequest<AnalyticsReport>('/analytics/reports', { params: { range }, signal }),
};

export const auditApi = {
  list: (
    params: {
      page?: number;
      limit?: number;
      search?: string;
      action?: string;
      outcome?: string;
      dateFrom?: string;
      dateTo?: string;
    },
    signal?: AbortSignal,
  ) => apiRequest<AuditLog[]>('/audit-logs', { params, signal }),
};

export const sessionsApi = {
  list: (scope: 'mine' | 'all' = 'mine', signal?: AbortSignal) =>
    apiRequest<SessionRecord[]>('/sessions', { params: { scope }, signal }),
  revoke: (id: string) => apiRequest<null>(`/sessions/${id}`, { method: 'DELETE' }),
  revokeOthers: () => apiRequest<{ revokedCount: number }>('/sessions/others', { method: 'DELETE' }),
  revokeAll: () => apiRequest<{ revokedCount: number }>('/sessions/all', { method: 'DELETE' }),
};

export const securityApi = {
  summary: (signal?: AbortSignal) => apiRequest<SecuritySummary>('/security/summary', { signal }),
  unlockUser: (id: string) => apiRequest<User>(`/security/unlock/${id}`, { method: 'POST' }),
};

export const notificationsApi = {
  list: (params?: { filter?: 'all' | 'unread'; type?: string }, signal?: AbortSignal) =>
    apiRequest<{ items: NotificationItem[]; unreadCount: number }>('/notifications', {
      params,
      signal,
    }),
  markRead: (id: string) =>
    apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () =>
    apiRequest<{ modifiedCount: number }>('/notifications/read-all', { method: 'PATCH' }),
};

export const settingsApi = {
  getSystem: (signal?: AbortSignal) =>
    apiRequest<SystemSettings>('/settings/system', { signal }),
  updateSystem: (payload: Partial<SystemSettings>) =>
    apiRequest<SystemSettings>('/settings/system', { method: 'PATCH', body: payload }),
  updateMyProfile: (payload: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    department?: string;
    avatar?: string;
    preferences?: User['preferences'];
  }) => apiRequest<User>('/settings/profile', { method: 'PATCH', body: payload }),
};

export const importApi = {
  downloadTemplate: (format: 'csv' | 'xlsx') =>
    apiDownloadBlob('/import-export/template', { format }),
  validateFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<ImportValidationResult>('/import-export/validate', {
      method: 'POST',
      body: formData,
    });
  },
  commitImport: (
    rows: {
      firstName: string;
      lastName: string;
      email: string;
      username: string;
      department?: string;
      roleName?: string;
    }[],
  ) =>
    apiRequest<{ createdCount: number; skippedCount: number; errors: string[] }>(
      '/import-export/commit',
      {
        method: 'POST',
        body: { rows },
      },
    ),
};

export const systemApi = {
  health: (signal?: AbortSignal) =>
    apiRequest<{
      status: string;
      database: string;
      uptimeSeconds: number;
      timestamp: string;
    }>('/health', { signal, skipAuthRefresh: true }),
  searchGlobal: (q: string, signal?: AbortSignal) =>
    apiRequest<{ users: User[]; roles: Role[]; groups: Group[] }>('/search', {
      params: { q },
      signal,
    }),
};
