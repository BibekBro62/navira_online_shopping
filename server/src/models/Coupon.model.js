import mongoose from 'mongoose';

import { COUPON_DISCOUNT_TYPE_VALUES, COUPON_DISCOUNT_TYPES } from '../constants/enums.js';

const { Schema } = mongoose;

/** One redemption record. `usedCount` is a denormalized counter kept in sync by the Phase 3 coupon service (atomic $inc + redemption push). */
const redemptionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    discountAmount: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'Discount amount must be integer paisa' },
    },
    redeemedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const paisa = (extra = {}) => ({
  type: Number,
  min: [0, 'Amounts cannot be negative'],
  // Nullable money fields (maxDiscountAmount) legitimately hold null.
  validate: {
    validator: (value) => value == null || Number.isInteger(value),
    message: 'Amounts must be integer paisa',
  },
  ...extra,
});

const couponSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
      match: [/^[A-Z0-9][A-Z0-9-_]*$/, 'Coupon code may only contain letters, digits, "-" and "_"'],
    },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    discountType: { type: String, required: true, enum: COUPON_DISCOUNT_TYPE_VALUES },
    /**
     * PERCENTAGE: whole percent, 1–90 (validated in pre-validate).
     * FLAT: amount in integer PAISA.
     */
    discountValue: paisa({ required: true }),
    /** Minimum cart subtotal (PAISA) required to redeem; 0 = no minimum. */
    minOrderAmount: paisa({ default: 0 }),
    /** Optional cap (PAISA) for percentage discounts; null = uncapped. */
    maxDiscountAmount: paisa({ default: null }),
    startsAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true, index: true },
    /** null = unlimited global redemptions. */
    usageLimit: {
      type: Number,
      default: null,
      min: [1, 'Usage limit must be at least 1'],
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: 'Usage limit must be a whole number',
      },
    },
    usedCount: { type: Number, default: 0, min: 0 },
    /** Max times ONE customer may redeem this code (default 1). */
    perUserLimit: {
      type: Number,
      default: 1,
      min: [1, 'Per-user limit must be at least 1'],
      validate: { validator: Number.isInteger, message: 'Per-user limit must be a whole number' },
    },
    redemptions: { type: [redemptionSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

couponSchema.pre('validate', function validateCouponRules() {
  if (this.discountType === COUPON_DISCOUNT_TYPES.PERCENTAGE) {
    if (!Number.isInteger(this.discountValue) || this.discountValue < 1 || this.discountValue > 90) {
      throw new Error('Percentage discountValue must be a whole number between 1 and 90');
    }
  } else if (this.discountType === COUPON_DISCOUNT_TYPES.FLAT) {
    if (!Number.isInteger(this.discountValue) || this.discountValue <= 0) {
      throw new Error('Flat discountValue must be a positive amount in paisa');
    }
  }
  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    throw new Error('expiresAt must be after startsAt');
  }
  if (
    this.maxDiscountAmount != null &&
    this.discountType === COUPON_DISCOUNT_TYPES.FLAT &&
    this.maxDiscountAmount < this.discountValue
  ) {
    throw new Error('maxDiscountAmount cannot be less than a flat discountValue');
  }
});

couponSchema.virtual('isExpired').get(function isExpired() {
  return this.expiresAt ? this.expiresAt.getTime() < Date.now() : false;
});

couponSchema.index({ isActive: 1, expiresAt: 1 });
couponSchema.index({ 'redemptions.user': 1 });

export default mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);
