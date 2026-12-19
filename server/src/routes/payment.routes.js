import { Router } from 'express';

import * as orderController from '../controllers/order.controller.js';

/**
 * eSewa browser callbacks. These are intentionally unauthenticated (eSewa
 * redirects the customer's browser here — no session cookies are involved)
 * and unvalidated by schema: the Base64 `data` payload is decoded and its
 * HMAC signature + transaction status verified server-side in
 * order.service.handleEsewaCallback before anything is trusted. Outcomes
 * redirect the browser to the storefront return page.
 *
 * IMPORTANT: eSewa returns the browser with a GET ?data=… redirect to the
 * success/failure URLs, so both GET and POST must be registered — a
 * POST-only route surfaces as a raw 404 JSON page after a real payment.
 */
const router = Router();

router.get('/esewa/callback', orderController.esewaCallback);
router.post('/esewa/callback', orderController.esewaCallback);
router.get('/esewa/failure', orderController.esewaFailureCallback);
router.post('/esewa/failure', orderController.esewaFailureCallback);

export default router;
