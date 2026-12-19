import cartService from '../services/cart.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

export const previewCart = asyncHandler(async (req, res) => {
  const cart = await cartService.previewCart(req.validated.body, req.user?._id || null);
  return sendSuccess(res, 200, 'Cart priced successfully', cart);
});

export const validateCoupon = asyncHandler(async (req, res) => {
  const coupon = await cartService.validateCouponForCart(
    req.validated.body,
    req.user?._id || null,
  );
  return sendSuccess(res, 200, 'Coupon is valid', coupon);
});
