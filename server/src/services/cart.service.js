import { AppError } from '../utils/AppError.js';
import couponService from './coupon.service.js';
import pricingService from './pricing.service.js';

/**
 * Server-authoritative cart pricing. The storefront cart (Zustand) is a UX
 * convenience only — every preview/checkout re-prices from MongoDB, applies
 * coupons, and (when a delivery zone is known) quotes the exact fee that
 * checkout will charge. totalAmount is null-fee-aware: without a zone it is
 * the merchandise total, ready for the fee to be added at checkout.
 */

export async function previewCart({ items, couponCode, deliveryZone }, userId = null) {
  if (!Array.isArray(items) || items.length === 0) {
    throw AppError.badRequest('Cart is empty');
  }
  const { items: pricedItems, subtotal } = await pricingService.loadPricedItems(items);

  let discountAmount = 0;
  let couponInfo = null;
  if (couponCode) {
    const { coupon, discountAmount: discount } = await couponService.validateCoupon(
      couponCode,
      userId,
      subtotal,
    );
    discountAmount = discount;
    couponInfo = {
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    };
  }

  const fee = pricingService.calcDeliveryFee({
    subtotal,
    discountAmount,
    address: deliveryZone || null,
  });

  return {
    items: pricedItems,
    subtotal,
    discountAmount,
    coupon: couponInfo,
    deliveryFee: fee.deliveryFee,
    isInsideKathmanduValley: fee.isInsideValley,
    freeShippingApplied: fee.freeShippingApplied,
    totalAmount:
      fee.deliveryFee === null
        ? subtotal - discountAmount
        : subtotal - discountAmount + fee.deliveryFee,
    currency: 'NPR',
  };
}

export async function validateCouponForCart({ code, items }, userId = null) {
  const { subtotal } = await pricingService.loadPricedItems(items);
  const { coupon, discountAmount } = await couponService.validateCoupon(code, userId, subtotal);
  return {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minOrderAmount: coupon.minOrderAmount,
    expiresAt: coupon.expiresAt,
    subtotal,
    discountAmount,
  };
}

export const cartService = { previewCart, validateCouponForCart };
export default cartService;
