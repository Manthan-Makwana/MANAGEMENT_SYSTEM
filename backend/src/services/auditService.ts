import crypto from 'crypto';
import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../config/logger.js';

const FORBIDDEN_METADATA_KEYS = new Set([
  'password',
  'passwordHash',
  'authorization',
  'cookie',
  'token',
  'refreshToken',
  'accessToken',
  'secret',
]);

function scrubMetadata(meta?: Record<string, unknown>): Record<string, unknown> {
  if (!meta) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (FORBIDDEN_METADATA_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

export async function recordAuditEvent(params: {
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string;
  outcome: 'success' | 'failure';
  safeMetadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const eventId = `EVT-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    await AuditLog.create({
      eventId,
      actorId: params.actorId || null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId || '',
      outcome: params.outcome,
      safeMetadata: scrubMetadata(params.safeMetadata),
    });
  } catch (err) {
    logger.warn({ err: (err as Error).message, action: params.action }, 'Failed to write audit log');
  }
}
