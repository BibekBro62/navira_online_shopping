import { z } from 'zod';

import {
  GENDERS,
  HEX_COLOR_REGEX,
  PRODUCT_CATEGORIES,
  SIZES,
} from '../constants/enums.js';

/** Admin product payloads arrive as a JSON string inside multipart form-data
 * (`payload` field) alongside image files — see upload.middleware.js. */

const paisaInt = z.number().int().min(0);

export const variantInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .max(40)
    .regex(/^[A-Z0-9][A-Z0-9-_]*$/, 'SKU may only contain letters, digits, "-" and "_"'),
  size: z.enum(SIZES),
  colorName: z.string().trim().min(1).max(50),
  colorHex: z.string().trim().regex(HEX_COLOR_REGEX, 'Color must be a #RRGGBB hex value'),
  stock: z.number().int().min(0),
  isActive: z.boolean().optional(),
});

function compareAtPriceCheck(value, ctx) {
  if (
    value.price !== undefined &&
    value.compareAtPrice != null &&
    value.compareAtPrice < value.price
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['compareAtPrice'],
      message: 'compareAtPrice must be greater than or equal to price',
    });
  }
}

const baseProductSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens')
    .optional(),
  description: z.string().trim().min(10).max(10_000),
  brand: z.string().trim().max(80).optional(),
  fabricComposition: z.string().trim().min(1).max(500),
  careInstructions: z.string().trim().min(1).max(2000),
  category: z.enum(PRODUCT_CATEGORIES),
  gender: z.enum(GENDERS),
  price: paisaInt,
  compareAtPrice: paisaInt.nullable().optional(),
  variants: z
    .array(variantInputSchema)
    .min(1, 'At least one variant is required')
    .max(100)
    .refine(
      (variants) => new Set(variants.map((v) => v.sku)).size === variants.length,
      { message: 'Variant SKUs must be unique within a product' },
    ),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const createProductSchema = baseProductSchema.superRefine(compareAtPriceCheck);

export const updateProductSchema = baseProductSchema
  .partial()
  .superRefine((value, ctx) => {
    compareAtPriceCheck(value, ctx);
    if (Object.keys(value).length === 0) {
      ctx.addIssue({ code: 'custom', path: [], message: 'Provide at least one field to update' });
    }
  });

const jsonField = (schema) =>
  z
    .string()
    .transform((value, ctx) => {
      try {
        return JSON.parse(value);
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Multipart "payload" field must be valid JSON' });
        return z.NEVER;
      }
    })
    .pipe(schema);

export const createProductMultipartSchema = z.object({
  payload: jsonField(createProductSchema),
});

export const updateProductMultipartSchema = z.object({
  payload: jsonField(updateProductSchema),
  removedImages: jsonField(z.array(z.string()).max(20)).optional(),
});

const booleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');

export const productListQuerySchema = z
  .object({
    category: z.enum(PRODUCT_CATEGORIES).optional(),
    gender: z.enum(GENDERS).optional(),
    size: z.enum(SIZES).optional(),
    color: z.string().trim().min(1).max(50).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    featured: booleanQuery.optional(),
    inStock: booleanQuery.optional(),
    sort: z
      .enum(['newest', 'price-asc', 'price-desc', 'best-selling', 'rating'])
      .default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    { message: 'minPrice must be less than or equal to maxPrice', path: ['minPrice'] },
  );

export const adminProductListQuerySchema = z.intersection(
  productListQuerySchema,
  z.object({ isActive: booleanQuery.optional() }),
);

export const productIdentifierParamsSchema = z.object({
  identifier: z.string().min(1).max(200),
});

export const productIdParamsSchema = z.object({
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid product id'),
});
