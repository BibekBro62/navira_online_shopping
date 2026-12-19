import { Router } from 'express';

import * as adminController from '../controllers/admin.controller.js';
import * as couponController from '../controllers/coupon.controller.js';
import * as orderController from '../controllers/order.controller.js';
import * as productController from '../controllers/product.controller.js';
import { ROLES } from '../constants/enums.js';
import { protect } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/rbac.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  adminReviewsQuerySchema,
  customerIdParamsSchema,
  customerListQuerySchema,
  dashboardQuerySchema,
  setBlockedSchema,
  setReviewVisibilitySchema,
} from '../validators/admin.validator.js';
import { reviewParamsSchema } from '../validators/review.validator.js';
import {
  couponIdParamsSchema,
  couponListQuerySchema,
  createCouponSchema,
  updateCouponSchema,
} from '../validators/coupon.validator.js';
import {
  adminOrdersQuerySchema,
  orderIdParamsSchema,
  updateOrderStatusSchema,
} from '../validators/order.validator.js';

const router = Router();

// Every /admin route requires an authenticated admin or superadmin.
router.use(protect, authorize(ROLES.ADMIN, ROLES.SUPERADMIN));

// Orders & delivery
router.get('/orders', validate({ query: adminOrdersQuerySchema }), orderController.adminListOrders);
router.get(
  '/orders/:orderId',
  validate({ params: orderIdParamsSchema }),
  orderController.adminGetOrder,
);
router.patch(
  '/orders/:orderId/status',
  validate({ params: orderIdParamsSchema, body: updateOrderStatusSchema }),
  orderController.adminUpdateOrderStatus,
);

// Inventory alerts
router.get('/products/low-stock', productController.adminLowStockProducts);

// Coupons (manager UI lands in Phase 5; APIs are complete here)
router.get('/coupons', validate({ query: couponListQuerySchema }), couponController.listCoupons);
router.post('/coupons', validate({ body: createCouponSchema }), couponController.createCoupon);
router.get(
  '/coupons/:couponId',
  validate({ params: couponIdParamsSchema }),
  couponController.getCoupon,
);
router.patch(
  '/coupons/:couponId',
  validate({ params: couponIdParamsSchema, body: updateCouponSchema }),
  couponController.updateCoupon,
);
router.delete(
  '/coupons/:couponId',
  validate({ params: couponIdParamsSchema }),
  couponController.deactivateCoupon,
);

// Dashboard analytics
router.get('/dashboard', validate({ query: dashboardQuerySchema }), adminController.getDashboard);

// Customer management
router.get('/customers', validate({ query: customerListQuerySchema }), adminController.listCustomers);
router.get(
  '/customers/:customerId',
  validate({ params: customerIdParamsSchema }),
  adminController.getCustomer,
);
router.patch(
  '/customers/:customerId/block',
  validate({ params: customerIdParamsSchema, body: setBlockedSchema }),
  adminController.setCustomerBlocked,
);

// Review moderation
router.get('/reviews', validate({ query: adminReviewsQuerySchema }), adminController.listReviewsAdmin);
router.patch(
  '/reviews/:reviewId/visibility',
  validate({ params: reviewParamsSchema, body: setReviewVisibilitySchema }),
  adminController.setReviewVisibility,
);

export default router;
