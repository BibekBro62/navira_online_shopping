import { z } from 'zod';

import { NEPAL_PROVINCES } from '@/utils/constants';

export const addressSchema = z.object({
  label: z.string().trim().max(30).optional(),
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+977[- ]?)?9[678]\d{8}$/, 'Enter a valid Nepali mobile number'),
  email: z.email('Enter a valid email').optional().or(z.literal('')),
  province: z.enum(NEPAL_PROVINCES, { message: 'Select a province' }),
  district: z.string().trim().min(1, 'District is required').max(80),
  municipality: z.string().trim().min(1, 'Municipality / city is required').max(120),
  landmark: z.string().trim().max(120).optional(),
  addressLine: z.string().trim().min(1, 'Street address is required').max(200),
  postalCode: z.string().trim().max(10).optional(),
});

export type AddressFormValues = z.infer<typeof addressSchema>;
