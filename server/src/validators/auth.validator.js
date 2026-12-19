import { z } from 'zod';

import { NEPAL_MOBILE_REGEX, NEPAL_PROVINCES } from '../constants/enums.js';

const emailSchema = z
  .string()
  .trim()
  .max(254)
  .toLowerCase()
  .pipe(z.email('Please provide a valid email'));

/**
 * Password policy: 8–72 chars (72 is bcrypt's byte limit — longer inputs are
 * silently truncated by the algorithm, so reject them instead), with at
 * least one letter and one digit.
 */
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one digit');

const phoneSchema = z
  .string()
  .trim()
  .regex(NEPAL_MOBILE_REGEX, 'Please provide a valid Nepali mobile number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: emailSchema,
  phone: phoneSchema.optional(),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(72),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: phoneSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

/** Mirrors the address subdocument in User.model.js (validation layer). */
export const addressSchema = z.object({
  label: z.string().trim().max(30).optional(),
  fullName: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: emailSchema.optional(),
  province: z.enum(NEPAL_PROVINCES),
  district: z.string().trim().min(1).max(80),
  municipality: z.string().trim().min(1).max(120),
  landmark: z.string().trim().max(120).optional(),
  addressLine: z.string().trim().min(1).max(200),
  postalCode: z.string().trim().max(10).optional(),
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = addressSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one field to update' },
);

export const addressParamsSchema = z.object({
  addressId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid address id'),
});
