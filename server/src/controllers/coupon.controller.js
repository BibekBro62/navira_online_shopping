import couponService from '../services/coupon.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

export const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.createCoupon(req.validated.body, req.user._id);
  return sendSuccess(res, 201, 'Coupon created successfully', { coupon });
});

export const listCoupons = asyncHandler(async (req, res) => {
  const { coupons, pagination } = await couponService.listCoupons(req.validated.query);
  return sendSuccess(res, 200, 'Coupons fetched successfully', { coupons, pagination });
});

export const getCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.getCouponById(req.validated.params.couponId);
  return sendSuccess(res, 200, 'Coupon fetched successfully', { coupon });
});

export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.updateCoupon(
    req.validated.params.couponId,
    req.validated.body,
  );
  return sendSuccess(res, 200, 'Coupon updated successfully', { coupon });
});

export const deactivateCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.deactivateCoupon(req.validated.params.couponId);
  return sendSuccess(res, 200, 'Coupon deactivated successfully', { coupon });
});
