import { Router } from 'express';

import * as orderController from '../controllers/order.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  checkoutSchema,
  myOrdersQuerySchema,
  orderIdentifierParamsSchema,
} from '../validators/order.validator.js';

const router = Router();

router.post('/', protect, validate({ body: checkoutSchema }), orderController.checkout);
router.get(
  '/me',
  protect,
  validate({ query: myOrdersQuerySchema }),
  orderController.listMyOrders,
);
router.get(
  '/:orderIdentifier',
  protect,
  validate({ params: orderIdentifierParamsSchema }),
  orderController.getMyOrder,
);
router.post(
  '/:orderIdentifier/cancel',
  protect,
  validate({ params: orderIdentifierParamsSchema }),
  orderController.cancelMyOrder,
);
router.get(
  '/:orderIdentifier/payment-status',
  protect,
  validate({ params: orderIdentifierParamsSchema }),
  orderController.getPaymentStatus,
);

export default router;
