import mongoose, { Document, Schema } from 'mongoose';

export const ALL_PERMISSIONS = [
  'users.read',
  'users.create',
  'users.update',
  'users.delete',
  'users.restore',
  'users.export',
  'roles.read',
  'roles.manage',
  'groups.read',
  'groups.manage',
  'audit.read',
  'analytics.read',
  'sessions.manage',
  'settings.manage',
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export interface IRole extends Document {
  name: string;
  description: string;
  permissions: PermissionKey[];
  isSystemRole: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 280,
      default: '',
    },
    permissions: {
      type: [String],
      enum: ALL_PERMISSIONS,
      default: [],
    },
    isSystemRole: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

export const Role = mongoose.model<IRole>('Role', roleSchema);

export const DEFAULT_SYSTEM_ROLES: {
  name: string;
  description: string;
  permissions: PermissionKey[];
  isSystemRole: boolean;
}[] = [
  {
    name: 'Super Admin',
    description: 'Full system administration with unrestricted governance and safeguards.',
    permissions: [...ALL_PERMISSIONS],
    isSystemRole: true,
  },
  {
    name: 'Admin',
    description:
      'Manage ordinary users, user groups, account statuses, analytics, and authorized audit logs.',
    permissions: [
      'users.read',
      'users.create',
      'users.update',
      'users.delete',
      'users.restore',
      'users.export',
      'roles.read',
      'groups.read',
      'groups.manage',
      'audit.read',
      'analytics.read',
      'sessions.manage',
    ],
    isSystemRole: true,
  },
  {
    name: 'Manager',
    description: 'View and manage permitted users, groups, and operational analytics.',
    permissions: [
      'users.read',
      'users.update',
      'users.export',
      'roles.read',
      'groups.read',
      'groups.manage',
      'analytics.read',
    ],
    isSystemRole: true,
  },
  {
    name: 'User',
    description: 'Standard workspace user able to view and edit permitted fields in own profile.',
    permissions: [],
    isSystemRole: true,
  },
];
