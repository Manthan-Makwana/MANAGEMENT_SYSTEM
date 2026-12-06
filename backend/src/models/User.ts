import mongoose, { Document, Schema, Types } from 'mongoose';

export type AccountStatus =
  | 'Active'
  | 'Inactive'
  | 'Pending'
  | 'Suspended'
  | 'Locked'
  | 'Deleted';

export interface IUser extends Document {
  userId: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone?: string;
  passwordHash: string;
  avatar?: string;
  roleId: Types.ObjectId;
  groupIds: Types.ObjectId[];
  department?: string;
  status: AccountStatus;
  emailVerified: boolean;
  lastLoginAt?: Date | null;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  deletedAt?: Date | null;
  deletedBy?: Types.ObjectId | null;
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
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 32,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatar: {
      type: String,
      trim: true,
      default: '',
    },
    roleId: {
      type: Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
      index: true,
    },
    groupIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Group',
      },
    ],
    department: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
      index: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Pending', 'Suspended', 'Locked', 'Deleted'],
      default: 'Active',
      index: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    preferences: {
      theme: {
        type: String,
        enum: ['dark', 'light', 'system'],
        default: 'dark',
      },
      notifications: {
        securityAlerts: { type: Boolean, default: true },
        userEvents: { type: Boolean, default: true },
        roleChanges: { type: Boolean, default: true },
        systemUpdates: { type: Boolean, default: true },
      },
      defaultPageSize: { type: Number, default: 10 },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  },
);

userSchema.index({ status: 1, deletedAt: 1, createdAt: -1 });
userSchema.index({ firstName: 1, lastName: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
