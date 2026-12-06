import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  MONGODB_URI: z.string().optional().default(''),
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().optional().default(''),
  JWT_REFRESH_SECRET: z.string().optional().default(''),
  ACCESS_TOKEN_EXPIRY: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRY: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  AUTO_PURGE_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),
});

const parsed = envSchema.parse(process.env);

const isProd = parsed.NODE_ENV === 'production';

// In development/test, generate ephemeral per-process cryptographic secrets if not provided,
// so no predictable hardcoded secret strings ever exist in source code.
const jwtAccessSecret =
  parsed.JWT_ACCESS_SECRET && parsed.JWT_ACCESS_SECRET.length >= 32
    ? parsed.JWT_ACCESS_SECRET
    : isProd
      ? ''
      : crypto.randomBytes(48).toString('hex');

const jwtRefreshSecret =
  parsed.JWT_REFRESH_SECRET && parsed.JWT_REFRESH_SECRET.length >= 32
    ? parsed.JWT_REFRESH_SECRET
    : isProd
      ? ''
      : crypto.randomBytes(48).toString('hex');

if (isProd && (!jwtAccessSecret || !jwtRefreshSecret)) {
  throw new Error(
    'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (>= 32 chars) must be set in production.',
  );
}

export const env = {
  ...parsed,
  JWT_ACCESS_SECRET: jwtAccessSecret,
  JWT_REFRESH_SECRET: jwtRefreshSecret,
};
