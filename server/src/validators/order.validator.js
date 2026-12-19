import { z } from 'zod';

import {
  ORDER_STATUSES,
  PAYMENT_METHOD_VALUES,
  PAYMENT_STATUSES,
} from '../constants/enums.js';
import { addressSchema } from './auth.validator.js';
import { cartItemSchema } from './cart.validator.js';

export const checkoutSchema = z
  .object({
    items: z.array(cartItemSchema).min(1).max(50),
    paymentMethod: z.enum(PAYMENT_METHOD_VALUES),
    couponCode: z.string().trim().toUpperCase().min(1).max(40).optional(),
    customerNote: z.string().trim().max(500).optional(),
    /** Exactly one delivery source: saved address id OR inline address. */
    addressId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid address id').optional(),
    shippingAddress: addressSchema.optional(),
  })
  .refine((value) => Boolean(value.addressId) !== Boolean(value.shippingAddress), {
    message: 'Provide exactly one of addressId or shippingAddress',
    path: ['addressId'],
  });

export const esewaCallbackSchema = z.object({
  data: z.string().min(1, 'eSewa callback data is required'),
});

export const orderIdentifierParamsSchema = z.object({
  orderIdentifier: z.string().min(1).max(64),
});

export const orderIdParamsSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid order id'),
});

const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

export const myOrdersQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  ...paginationFields,
});

export const adminOrdersQuerySchema = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    paymentMethod: z.enum(PAYMENT_METHOD_VALUES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    ...paginationFields,
  })
  .refine(
    (value) => !value.from || !value.to || value.from <= value.to,
    { message: '"from" must be before or equal to "to"', path: ['from'] },
  );

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  courierName: z.string().trim().min(1).max(80).optional(),
  trackingNumber: z.string().trim().min(1).max(60).optional(),
  note: z.string().trim().max(500).optional(),
});
