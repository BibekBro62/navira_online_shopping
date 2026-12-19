import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

export const createReviewSchema = z.object({
  productId: objectId,
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  comment: z.string().trim().min(3).max(2000),
});

const reviewFields = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120),
  comment: z.string().trim().min(3).max(2000),
});

export const updateReviewSchema = reviewFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const reviewParamsSchema = z.object({ reviewId: objectId });

export const productReviewsParamsSchema = z.object({ productId: objectId });

export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
