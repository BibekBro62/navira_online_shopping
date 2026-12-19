import { z } from 'zod';

import {
  COUPON_DISCOUNT_TYPES,
  COUPON_DISCOUNT_TYPE_VALUES,
} from '../constants/enums.js';

const paisaInt = z.number().int().min(0);

const baseCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .max(40)
    .regex(/^[A-Z0-9][A-Z0-9-_]*$/, 'Coupon code may only contain letters, digits, "-" and "_"'),
  description: z.string().trim().max(200).optional(),
  discountType: z.enum(COUPON_DISCOUNT_TYPE_VALUES),
  discountValue: z.number().int().min(1),
  minOrderAmount: paisaInt.optional(),
  maxDiscountAmount: paisaInt.nullable().optional(),
  startsAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date(),
  isActive: z.boolean().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  perUserLimit: z.number().int().min(1).optional(),
});

function couponWindowCheck(value, ctx) {
  if (
    value.discountType === COUPON_DISCOUNT_TYPES.PERCENTAGE &&
    value.discountValue !== undefined &&
    value.discountValue > 90
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['discountValue'],
      message: 'Percentage discountValue must be at most 90',
    });
  }
  if (value.startsAt && value.expiresAt && value.expiresAt <= value.startsAt) {
    ctx.addIssue({
      code: 'custom',
      path: ['expiresAt'],
      message: 'expiresAt must be after startsAt',
    });
  }
}

export const createCouponSchema = baseCouponSchema.superRefine(couponWindowCheck);

export const updateCouponSchema = baseCouponSchema
  .partial()
  .superRefine((value, ctx) => {
    couponWindowCheck(value, ctx);
    if (Object.keys(value).length === 0) {
      ctx.addIssue({ code: 'custom', path: [], message: 'Provide at least one field to update' });
    }
  });

export const couponIdParamsSchema = z.object({
  couponId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid coupon id'),
});

export const couponListQuerySchema = z.object({
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
