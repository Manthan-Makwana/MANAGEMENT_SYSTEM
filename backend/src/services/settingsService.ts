import { env } from '../config/env.js';
import { SystemSettings, type ISystemSettings } from '../models/SystemSettings.js';
import { AppError } from '../utils/helpers.js';

export async function getSystemSettings(): Promise<ISystemSettings> {
  let settings = await SystemSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await SystemSettings.create({
      key: 'global',
      retentionDays: env.RETENTION_DAYS,
      autoPurgeEnabled: env.AUTO_PURGE_ENABLED,
    });
  }
  return settings;
}

export async function assertPasswordPolicy(password: string): Promise<void> {
  const settings = await getSystemSettings();

  if (password.length < settings.passwordMinLength) {
    throw new AppError(
      `Password must be at least ${settings.passwordMinLength} characters`,
      422,
      'PASSWORD_POLICY_VIOLATION',
    );
  }
  if (settings.requireUppercase && !/[A-Z]/.test(password)) {
    throw new AppError(
      'Password must include at least one uppercase letter',
      422,
      'PASSWORD_POLICY_VIOLATION',
    );
  }
  if (settings.requireNumber && !/\d/.test(password)) {
    throw new AppError(
      'Password must include at least one numeric digit',
      422,
      'PASSWORD_POLICY_VIOLATION',
    );
  }
  if (settings.requireSpecialChar && !/[^A-Za-z0-9]/.test(password)) {
    throw new AppError(
      'Password must include at least one special character',
      422,
      'PASSWORD_POLICY_VIOLATION',
    );
  }
}
