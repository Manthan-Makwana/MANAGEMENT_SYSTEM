import mongoose, { Document, Schema } from 'mongoose';

export interface ISystemSettings extends Document {
  key: string;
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
  updatedAt: Date;
}

const systemSettingsSchema = new Schema<ISystemSettings>(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    retentionDays: { type: Number, default: 30, min: 1, max: 365 },
    autoPurgeEnabled: { type: Boolean, default: true },
    maxFailedLoginAttempts: { type: Number, default: 5, min: 3, max: 20 },
    lockoutDurationMinutes: { type: Number, default: 15, min: 1, max: 1440 },
    passwordMinLength: { type: Number, default: 8, min: 8, max: 64 },
    requireUppercase: { type: Boolean, default: true },
    requireNumber: { type: Boolean, default: true },
    requireSpecialChar: { type: Boolean, default: true },
    sessionIdleTimeoutMinutes: { type: Number, default: 60, min: 5, max: 1440 },
    defaultPaginationSize: { type: Number, default: 10, min: 5, max: 100 },
    allowSelfPasswordReset: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        delete ret.key;
        return ret;
      },
    },
  },
);

export const SystemSettings = mongoose.model<ISystemSettings>(
  'SystemSettings',
  systemSettingsSchema,
);
