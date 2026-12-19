import { Router } from 'express';

import * as cartController from '../controllers/cart.controller.js';
import { optionalAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { previewCartSchema, validateCouponSchema } from '../validators/cart.validator.js';

/**
 * Mounted at the API root in routes/index.js:
 *   POST /cart/preview        server-authoritative re-pricing (+coupon, +zone fee)
 *   POST /coupons/validate    discount quote for a cart without placing an order
 * Both work anonymously (per-user coupon limits apply once logged in).
 */
const router = Router();

router.post(
  '/cart/preview',
  optionalAuth,
  validate({ body: previewCartSchema }),
  cartController.previewCart,
);

router.post(
  '/coupons/validate',
  optionalAuth,
  validate({ body: validateCouponSchema }),
  cartController.validateCoupon,
);

export default router;
