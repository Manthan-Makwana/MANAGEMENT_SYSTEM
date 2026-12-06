export type AccountStatus =
  | 'Active'
  | 'Inactive'
  | 'Pending'
  | 'Suspended'
  | 'Locked'
  | 'Deleted';

export type PermissionKey =
  | 'users.read'
  | 'users.create'
  | 'users.update'
  | 'users.delete'
  | 'users.restore'
  | 'users.export'
  | 'roles.read'
  | 'roles.manage'
  | 'groups.read'
  | 'groups.manage'
  | 'audit.read'
  | 'analytics.read'
  | 'sessions.manage'
  | 'settings.manage';

export const ALL_PERMISSIONS: {
  key: PermissionKey;
  label: string;
  category: string;
  description: string;
}[] = [
  { key: 'users.read', label: 'View Users', category: 'Users', description: 'View user directory and profile details' },
  { key: 'users.create', label: 'Create Users', category: 'Users', description: 'Create new user accounts or import users' },
  { key: 'users.update', label: 'Update Users', category: 'Users', description: 'Edit user details, status, and department' },
  { key: 'users.delete', label: 'Delete Users', category: 'Users', description: 'Soft-delete or permanently purge user accounts' },
  { key: 'users.restore', label: 'Restore Users', category: 'Users', description: 'Restore soft-deleted users from Recycle Bin' },
  { key: 'users.export', label: 'Export Users', category: 'Users', description: 'Export authorized user datasets to CSV/XLSX' },
  { key: 'roles.read', label: 'View Roles', category: 'Access Control', description: 'View roles and permission matrices' },
  { key: 'roles.manage', label: 'Manage Roles', category: 'Access Control', description: 'Create, update, and delete custom roles' },
  { key: 'groups.read', label: 'View Groups', category: 'Groups', description: 'View departments and user groups' },
  { key: 'groups.manage', label: 'Manage Groups', category: 'Groups', description: 'Create groups and manage group membership' },
  { key: 'audit.read', label: 'View Audit Logs', category: 'Security', description: 'Inspect security and administrative audit trails' },
  { key: 'analytics.read', label: 'View Analytics', category: 'Insights', description: 'Access dashboard metrics and lifecycle reports' },
  { key: 'sessions.manage', label: 'Manage Sessions', category: 'Security', description: 'View and revoke active web sessions' },
  { key: 'settings.manage', label: 'System Settings', category: 'Administration', description: 'Configure global security, retention, and system policies' },
];

export interface Role {
  _id: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
  isSystemRole: boolean;
  userCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Group {
  _id: string;
  name: string;
  description: string;
  createdBy?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | string;
  memberCount?: number;
  members?: User[];
  createdAt: string;
  updatedAt: string;
}

export interface User {
  _id: string;
  userId: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone?: string;
  avatar?: string;
  roleId: Role | string;
  groupIds: (Group | string)[];
  department?: string;
  status: AccountStatus;
  emailVerified: boolean;
  lastLoginAt?: string | null;
  failedLoginAttempts: number;
  lockedUntil?: string | null;
  deletedAt?: string | null;
  deletedBy?: User | string | null;
  preferences?: {
    theme?: 'dark' | 'light' | 'system';
    notifications?: {
      securityAlerts: boolean;
      userEvents: boolean;
      roleChanges: boolean;
      systemUpdates: boolean;
    };
    defaultPageSize?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  _id: string;
  userId: User | string;
  deviceMetadata: {
    userAgent?: string;
    browser?: string;
    os?: string;
    ip?: string;
  };
  lastActiveAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  isCurrent?: boolean;
  createdAt: string;
}

export interface AuditLog {
  _id: string;
  eventId: string;
  actorId?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    userId: string;
  } | string | null;
  action: string;
  targetType: string;
  targetId?: string;
  outcome: 'success' | 'failure';
  safeMetadata?: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  recipientId: string;
  type: 'registration' | 'suspension' | 'security' | 'role_change' | 'restoration' | 'system';
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
}

export interface SystemSettings {
  _id?: string;
  retentionDays: number;
  autoPurgeEnabled: boolean;
  maxFailedLoginAttempts: number;
  lockoutDurationMinutes: number;
  passwordMinLength: number;
  requireUppercase: boolean;
  requireNumber: boolean;
  requireSpecialChar: boolean;
  sessionIdleTimeoutMinutes: number;
  defaultPaginationSize: number;
  allowSelfPasswordReset: boolean;
  updatedAt?: string;
}

export interface MetricStat {
  value: number;
  changePercent: number | null;
  sparkline: number[];
  hasHistoricalData: boolean;
}

export interface DashboardSummary {
  range: '7d' | '30d' | '90d';
  metrics: {
    totalUsers: MetricStat;
    activeUsers: MetricStat;
    newRegistrations: MetricStat;
    suspendedAccounts: MetricStat;
  };
  activityTrend: {
    label: string;
    registrations: number;
    logins: number;
  }[];
  roleDistribution: {
    name: string;
    count: number;
  }[];
  statusDistribution: {
    status: AccountStatus;
    count: number;
  }[];
  insights: {
    id: string;
    severity: 'info' | 'warning' | 'danger';
    message: string;
    actionPath?: string;
  }[];
  recentUsers: User[];
}

export interface SecuritySummary {
  failedLogins24h: number;
  lockedAccountsCount: number;
  suspendedAccountsCount: number;
  activeSessionsCount: number;
  passwordResets7d: number;
  lockedAccounts: User[];
  suspendedAccounts: User[];
  recentSecurityEvents: AuditLog[];
}

export interface AnalyticsReport {
  range: string;
  userGrowth: { period: string; totalUsers: number; newUsers: number }[];
  loginActivity: { period: string; success: number; failed: number }[];
  roleDistribution: { name: string; count: number }[];
  statusDistribution: { status: string; count: number }[];
  departmentDistribution: { department: string; count: number }[];
  lifecycleSummary: {
    activeCount: number;
    inactiveCount: number;
    pendingCount: number;
    suspendedCount: number;
    lockedCount: number;
    deletedCount: number;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  code?: string;
  errors?: { field: string; message: string }[];
}
