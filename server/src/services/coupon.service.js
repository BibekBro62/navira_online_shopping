import { COUPON_DISCOUNT_TYPES } from '../constants/enums.js';
import Coupon from '../models/Coupon.model.js';
import { AppError } from '../utils/AppError.js';
import { formatPaisa } from '../utils/money.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';

/**
 * Coupon math + lifecycle. Validation (`validateCoupon`) is side-effect free
 * (cart preview / checkout quote); redemption (`redeemCoupon`) is the atomic
 * global-usage guard applied when an order is created.
 */

export function computeDiscountAmount(coupon, subtotalPaisa) {
  if (coupon.discountType === COUPON_DISCOUNT_TYPES.PERCENTAGE) {
    let discount = Math.round((subtotalPaisa * coupon.discountValue) / 100);
    if (coupon.maxDiscountAmount != null) {
      discount = Math.min(discount, coupon.maxDiscountAmount);
    }
    return Math.min(discount, subtotalPaisa);
  }
  return Math.min(coupon.discountValue, subtotalPaisa);
}

export async function validateCoupon(code, userId, subtotalPaisa) {
  const normalizedCode = String(code || '').trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalizedCode }).lean();
  if (!coupon) {
    throw AppError.badRequest('Invalid coupon code', [
      { field: 'code', message: 'Coupon code not found' },
    ]);
  }
  if (!coupon.isActive) {
    throw AppError.badRequest('This coupon is no longer active', [
      { field: 'code', message: 'Coupon is inactive' },
    ]);
  }
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    throw AppError.badRequest('This coupon is not active yet');
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    throw AppError.badRequest('This coupon has expired', [
      { field: 'code', message: 'Coupon has expired' },
    ]);
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    throw AppError.badRequest('This coupon has reached its usage limit');
  }
  if (subtotalPaisa < (coupon.minOrderAmount || 0)) {
    throw AppError.badRequest(
      `This coupon requires a minimum order of Rs. ${formatPaisa(coupon.minOrderAmount)}`,
      [{ field: 'code', message: 'Cart subtotal is below the coupon minimum' }],
    );
  }
  if (userId) {
    const userRedemptions = (coupon.redemptions || []).filter(
      (redemption) => String(redemption.user) === String(userId),
    ).length;
    if (userRedemptions >= (coupon.perUserLimit || 1)) {
      throw AppError.badRequest('You have already used this coupon');
    }
  }

  const discountAmount = computeDiscountAmount(coupon, subtotalPaisa);
  if (discountAmount <= 0) {
    throw AppError.badRequest('This coupon does not apply to the current cart');
  }
  return { coupon, discountAmount };
}

/**
 * Atomically consume one global redemption. The $expr guard makes the
 * usage-limit check part of the update itself, so concurrent checkouts
 * cannot both slip past the limit. (Per-user limits are checked in
 * validateCoupon immediately before this runs; two simultaneous orders by
 * the same user could still race that softer check — accepted, documented.)
 */
export async function redeemCoupon(couponId, { userId, orderId, discountAmount }) {
  const updated = await Coupon.findOneAndUpdate(
    {
      _id: couponId,
      isActive: true,
      $or: [
        { usageLimit: null },
        { $expr: { $lt: ['$usedCount', '$usageLimit'] } },
      ],
    },
    {
      $inc: { usedCount: 1 },
      $push: { redemptions: { user: userId, order: orderId, discountAmount } },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.conflict('Coupon is no longer available (usage limit reached)');
  }
  return updated;
}

export async function createCoupon(data, userId) {
  try {
    const coupon = await Coupon.create({ ...data, createdBy: userId });
    return coupon.toObject();
  } catch (err) {
    if (err?.code === 11000) {
      throw AppError.conflict('A coupon with this code already exists', [
        { field: 'code', message: 'Code must be unique' },
      ]);
    }
    throw err;
  }
}

export async function listCoupons(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search) filter.code = { $regex: String(query.search).trim(), $options: 'i' };
  const [coupons, total] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Coupon.countDocuments(filter),
  ]);
  return { coupons, pagination: paginationMeta(total, page, limit) };
}

export async function getCouponById(couponId) {
  const coupon = await Coupon.findById(couponId).lean();
  if (!coupon) throw AppError.notFound('Coupon not found');
  return coupon;
}

export async function updateCoupon(couponId, data) {
  try {
    const coupon = await Coupon.findByIdAndUpdate(
      couponId,
      { $set: data },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    if (!coupon) throw AppError.notFound('Coupon not found');
    return coupon;
  } catch (err) {
    if (err?.code === 11000) {
      throw AppError.conflict('A coupon with this code already exists', [
        { field: 'code', message: 'Code must be unique' },
      ]);
    }
    throw err;
  }
}

/** Deactivation keeps redemptions/order references intact for auditing. */
export async function deactivateCoupon(couponId) {
  const coupon = await Coupon.findByIdAndUpdate(
    couponId,
    { $set: { isActive: false } },
    { returnDocument: 'after' },
  ).lean();
  if (!coupon) throw AppError.notFound('Coupon not found');
  return coupon;
}

export const couponService = {
  computeDiscountAmount,
  validateCoupon,
  redeemCoupon,
  createCoupon,
  listCoupons,
  getCouponById,
  updateCoupon,
  deactivateCoupon,
};
export default couponService;
