import { Router } from 'express';

import { env } from '../config/env.js';
import { sendSuccess } from '../utils/respond.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import cartRoutes from './cart.routes.js';
import orderRoutes from './order.routes.js';
import paymentRoutes from './payment.routes.js';
import productRoutes from './product.routes.js';
import reviewRoutes from './review.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  return sendSuccess(res, 200, 'API healthy', {
    status: 'ok',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/reviews', reviewRoutes);
router.use('/', cartRoutes); // POST /cart/preview, POST /coupons/validate
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes); // orders, low-stock, coupons (analytics in Phase 5)

export default router;
