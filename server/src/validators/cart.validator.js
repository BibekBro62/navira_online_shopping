import { z } from 'zod';

import { NEPAL_PROVINCES } from '../constants/enums.js';

export const cartItemSchema = z.object({
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid product id'),
  sku: z.string().trim().toUpperCase().min(1).max(40),
  quantity: z.number().int().min(1).max(99),
});

/** Minimal address info needed to quote a delivery zone in cart preview. */
export const deliveryZoneSchema = z.object({
  province: z.enum(NEPAL_PROVINCES),
  district: z.string().trim().min(1).max(80),
});

export const previewCartSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  couponCode: z.string().trim().toUpperCase().min(1).max(40).optional(),
  deliveryZone: deliveryZoneSchema.optional(),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().toUpperCase().min(1).max(40),
  items: z.array(cartItemSchema).min(1).max(50),
});
