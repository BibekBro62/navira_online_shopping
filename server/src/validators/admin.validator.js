import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', '12m']).default('30d'),
});

export const customerListQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  blocked: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const customerIdParamsSchema = z.object({
  customerId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid customer id'),
});

export const setBlockedSchema = z.object({
  isBlocked: z.boolean(),
});

export const adminReviewsQuerySchema = z.object({
  isVisible: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const setReviewVisibilitySchema = z.object({
  isVisible: z.boolean(),
});
