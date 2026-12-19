import { env } from '../config/env.js';
import orderService from '../services/order.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

// --- Customer order endpoints -------------------------------------------------

export const checkout = asyncHandler(async (req, res) => {
  const { order, payment } = await orderService.createOrder(req.user._id, req.validated.body);
  return sendSuccess(res, 201, 'Order created successfully', { order, payment });
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const { orders, pagination } = await orderService.listMyOrders(
    req.user._id,
    req.validated.query,
  );
  return sendSuccess(res, 200, 'Orders fetched successfully', { orders, pagination });
});

export const getMyOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderForUser(
    req.user._id,
    req.validated.params.orderIdentifier,
  );
  return sendSuccess(res, 200, 'Order fetched successfully', { order });
});

export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrderByCustomer(
    req.user._id,
    req.validated.params.orderIdentifier,
  );
  return sendSuccess(res, 200, 'Order cancelled successfully', { order });
});

/** Storefront return-page reconciliation (never trusts the redirect alone). */
export const getPaymentStatus = asyncHandler(async (req, res) => {
  const result = await orderService.reconcileEsewaPayment(
    req.user._id,
    req.validated.params.orderIdentifier,
  );
  return sendSuccess(res, 200, 'Payment status fetched successfully', result);
});

// --- eSewa browser callbacks (form POST from eSewa — no session auth) --------
// The browser must land back on the storefront, so outcomes are communicated
// via redirect query params. The storefront then confirms via
// GET /orders/:identifier/payment-status (signature + status-API re-check).

async function handleEsewaBrowserCallback(req, res, { isFailureCallback }) {
  const origin = env.CLIENT_ORIGINS[0];
  const failedRedirect = (orderNumber) =>
    res.redirect(
      302,
      `${origin}/checkout/return?payment=failed` +
        (orderNumber ? `&orderNumber=${encodeURIComponent(orderNumber)}` : ''),
    );

  try {
    // eSewa redirects back with GET ?data=…; POST callbacks carry it in the body.
    const rawData =
      typeof req.query?.data === 'string' ? req.query.data : req.body?.data;
    if (!rawData) return failedRedirect(null);

    const { order, paymentComplete } = await orderService.handleEsewaCallback(rawData);
    if (paymentComplete && !isFailureCallback) {
      return res.redirect(
        302,
        `${origin}/checkout/return?payment=success&orderNumber=${encodeURIComponent(order.orderNumber)}`,
      );
    }
    return failedRedirect(order?.orderNumber);
  } catch (err) {
    console.error('eSewa callback processing failed:', err?.message || err);
    return failedRedirect(null);
  }
}

export const esewaCallback = asyncHandler(async (req, res) =>
  handleEsewaBrowserCallback(req, res, { isFailureCallback: false }),
);

export const esewaFailureCallback = asyncHandler(async (req, res) =>
  handleEsewaBrowserCallback(req, res, { isFailureCallback: true }),
);

// --- Admin order endpoints ------------------------------------------------------

export const adminListOrders = asyncHandler(async (req, res) => {
  const { orders, pagination } = await orderService.listOrdersAdmin(req.validated.query);
  return sendSuccess(res, 200, 'Orders fetched successfully', { orders, pagination });
});

export const adminGetOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderAdmin(req.validated.params.orderId);
  return sendSuccess(res, 200, 'Order fetched successfully', { order });
});

export const adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrderStatus(
    req.validated.params.orderId,
    req.validated.body,
    req.user._id,
  );
  return sendSuccess(res, 200, 'Order status updated successfully', { order });
});
