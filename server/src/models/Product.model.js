import mongoose from 'mongoose';

import {
  GENDERS,
  HEX_COLOR_REGEX,
  LOW_STOCK_THRESHOLD,
  PRODUCT_CATEGORIES,
  SIZES,
} from '../constants/enums.js';
import { slugify } from '../utils/slugify.js';

const { Schema } = mongoose;

/**
 * One purchasable SKU: a Size × Color combination with its OWN stock count.
 * Overselling is prevented in Phase 3 by an atomic conditional update:
 *   findOneAndUpdate(
 *     { _id, 'variants.sku': sku, 'variants.stock': { $gte: qty } },
 *     { $inc: { 'variants.$.stock': -qty } }
 *   )
 * so two concurrent checkouts can never drive stock negative.
 * `price` lives on the Product (fashion SKUs of one style share a price);
 * money fields are INTEGER PAISA (see README "Money handling").
 */
export const variantSchema = new Schema(
  {
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
      match: [/^[A-Z0-9][A-Z0-9-_]*$/, 'SKU may only contain letters, digits, "-" and "_"'],
    },
    size: { type: String, required: true, enum: SIZES },
    colorName: { type: String, required: true, trim: true, maxlength: 50 },
    colorHex: {
      type: String,
      required: true,
      trim: true,
      match: [HEX_COLOR_REGEX, 'Color must be a #RRGGBB hex value'],
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Stock cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Stock must be a whole number',
      },
    },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
);

/** Cloudinary asset reference (Phase 3 uploads write these). */
const productImageSchema = new Schema(
  {
    publicId: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    alt: { type: String, trim: true, maxlength: 200, default: '' },
    isPrimary: { type: Boolean, default: false },
    position: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    slug: { type: String, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 10000 },
    brand: { type: String, trim: true, maxlength: 80, default: '' },
    fabricComposition: { type: String, required: true, trim: true, maxlength: 500 },
    careInstructions: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, required: true, enum: PRODUCT_CATEGORIES, index: true },
    gender: { type: String, required: true, enum: GENDERS, default: 'unisex', index: true },
    /** Selling price in PAISA (integer). NPR 1,499.00 is stored as 149900. */
    price: {
      type: Number,
      required: true,
      min: [0, 'Price cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Price must be integer paisa' },
    },
    /** Pre-discount ("was") price in PAISA; null when not on sale. */
    compareAtPrice: {
      type: Number,
      default: null,
      min: [0, 'Compare-at price cannot be negative'],
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: 'Compare-at price must be integer paisa',
      },
    },
    variants: {
      type: [variantSchema],
      required: true,
      validate: {
        validator: (variants) => Array.isArray(variants) && variants.length > 0,
        message: 'A product must have at least one size/color variant',
      },
    },
    images: { type: [productImageSchema], default: [] },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags) => tags.every((t) => t.length <= 30),
        message: 'Tags may be at most 30 characters',
      },
    },
    isFeatured: { type: Boolean, default: false, index: true },
    /** Inactive products are hidden from the storefront but kept for order history. */
    isActive: { type: Boolean, default: true, index: true },
    /** Denormalized from Review create/update (maintained by Phase 3 service). */
    ratingsAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingsCount: { type: Number, default: 0, min: 0 },
    /** Incremented atomically on confirmed orders; powers "Best Selling" sort. */
    soldCount: { type: Number, default: 0, min: 0, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

productSchema.pre('validate', function deriveSlugAndValidatePricing() {
  if (!this.slug && this.name) this.slug = slugify(this.name);
  if (this.slug) this.slug = slugify(this.slug);
  if (
    this.compareAtPrice != null &&
    this.price != null &&
    this.compareAtPrice < this.price
  ) {
    throw new Error('compareAtPrice must be greater than or equal to price');
  }
});

/** Sum of stock across active variants. */
productSchema.virtual('totalStock').get(function getTotalStock() {
  if (!Array.isArray(this.variants)) return 0;
  return this.variants
    .filter((variant) => variant.isActive)
    .reduce((sum, variant) => sum + (variant.stock || 0), 0);
});

productSchema.virtual('isLowStock').get(function getIsLowStock() {
  const total = this.totalStock;
  return total > 0 && total <= LOW_STOCK_THRESHOLD;
});

// Catalog + faceted-filter access patterns (Phase 3 list endpoint).
productSchema.index({ category: 1, gender: 1, isActive: 1, createdAt: -1 });
productSchema.index({ isActive: 1, isFeatured: 1, createdAt: -1 });
productSchema.index({ price: 1 });
// Every variant SKU is globally unique (multikey unique index).
productSchema.index({ 'variants.sku': 1 }, { unique: true });
// Full-text discovery (Phase 3 search); weighted so name matches rank first.
productSchema.index(
  { name: 'text', description: 'text', category: 'text', tags: 'text' },
  { weights: { name: 10, category: 5, tags: 3, description: 1 }, name: 'product_text' },
);

export default mongoose.models.Product || mongoose.model('Product', productSchema);
