import { Router } from 'express';

import * as authController from '../controllers/auth.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { authLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addressParamsSchema,
  addressSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Public credential endpoints (strict rate limiting)
router.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);

// Session lifecycle (cookies carry both tokens; no body validation needed)
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// Authenticated profile
router.get('/me', protect, authController.getMe);
router.patch('/me', protect, validate({ body: updateProfileSchema }), authController.updateMe);
router.post(
  '/change-password',
  protect,
  authLimiter,
  validate({ body: changePasswordSchema }),
  authController.changePassword,
);

// Authenticated address book (checkout source of shipping addresses)
router.get('/me/addresses', protect, authController.getAddresses);
router.post('/me/addresses', protect, validate({ body: addressSchema }), authController.addAddress);
router.patch(
  '/me/addresses/:addressId',
  protect,
  validate({ params: addressParamsSchema, body: updateAddressSchema }),
  authController.updateAddress,
);
router.delete(
  '/me/addresses/:addressId',
  protect,
  validate({ params: addressParamsSchema }),
  authController.deleteAddress,
);
router.post(
  '/me/addresses/:addressId/default',
  protect,
  validate({ params: addressParamsSchema }),
  authController.setDefaultAddress,
);

export default router;
