import path from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';
import { z } from 'zod';

// Load server/.env relative to this file so the app boots from any cwd.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(serverRoot, '.env'), quiet: true });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    BACKEND_URL: z.url().default('http://localhost:5000'),
    CLIENT_URL: z.string().default('http://localhost:5173'),

    MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

    JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
    JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    COOKIE_SECURE: z.enum(['true', 'false']).default('false'),

    SEED_SUPERADMIN_NAME: z.string().optional(),
    SEED_SUPERADMIN_EMAIL: z.string().optional(),
    SEED_SUPERADMIN_PASSWORD: z.string().optional(),

    CLOUDINARY_CLOUD_NAME: z.string().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
    CLOUDINARY_API_KEY: z.string().min(1, 'CLOUDINARY_API_KEY is required'),
    CLOUDINARY_API_SECRET: z.string().min(1, 'CLOUDINARY_API_SECRET is required'),

    ESEWA_MERCHANT_CODE: z.string().min(1, 'ESEWA_MERCHANT_CODE is required'),
    ESEWA_SECRET_KEY: z.string().min(1, 'ESEWA_SECRET_KEY is required'),
    ESEWA_GATEWAY_URL: z.url(),
    ESEWA_STATUS_URL: z.url(),

    DELIVERY_INSIDE_VALLEY_FEE: z.coerce.number().min(0).default(100),
    DELIVERY_OUTSIDE_VALLEY_FEE: z.coerce.number().min(0).default(200),
    FREE_SHIPPING_THRESHOLD: z.coerce.number().min(0).default(5000),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
      if (value[key].startsWith('change-me')) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} still has the template placeholder value — set a real secret in production`,
        });
      }
    }
    if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment configuration:\n${z.treeifyError(parsed.error)}`);
  throw new Error('Invalid environment configuration — see details above');
}

const data = parsed.data;

export const env = Object.freeze({
  ...data,
  /** Parsed CLIENT_URL entries — exact-match CORS allowlist (never "*": cookies are credentialed). */
  CLIENT_ORIGINS: Object.freeze(
    data.CLIENT_URL.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ),
  IS_PRODUCTION: data.NODE_ENV === 'production',
  IS_DEVELOPMENT: data.NODE_ENV === 'development',
});

export default env;
