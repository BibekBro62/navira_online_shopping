import api, { unwrap } from '@/lib/axios';
import type { CartItemInput, CartPreview, CouponValidation } from '@/types/api';

export interface PreviewCartPayload {
  items: CartItemInput[];
  couponCode?: string;
  deliveryZone?: { province: string; district: string };
}

export async function previewCart(payload: PreviewCartPayload): Promise<CartPreview> {
  return unwrap<CartPreview>(api.post('/cart/preview', payload));
}

export async function validateCoupon(payload: {
  code: string;
  items: CartItemInput[];
}): Promise<CouponValidation> {
  return unwrap<CouponValidation>(api.post('/coupons/validate', payload));
}
