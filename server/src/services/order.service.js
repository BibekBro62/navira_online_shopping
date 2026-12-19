import crypto from 'node:crypto';

import { env } from '../config/env.js';
import { PAYMENT_METHODS } from '../constants/enums.js';
import Order from '../models/Order.model.js';
import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { paisaFromGatewayAmount } from '../utils/money.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';
import couponService from './coupon.service.js';
import esewaService from './esewa.service.js';
import inventoryService from './inventory.service.js';
import pricingService from './pricing.service.js';

/**
 * Order checkout + lifecycle + eSewa finalisation.
 *
 * Checkout is a small saga (no multi-doc transaction needed):
 *   price from DB → reserve stock atomically → create order → redeem coupon
 * Any later failure compensates: cancel the order and release stock exactly
 * once (Order.stockRestored is claimed with a conditional update, so double
 * callbacks/duplicate cancels can never double-restore).
 */

export const ALLOWED_TRANSITIONS = Object.freeze({
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
});

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function generateOrderNumber() {
  const now = new Date();
  const datePart =
    `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}` +
    `${String(now.getDate()).padStart(2, '0')}`;
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  const code = [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
  return `OCS-${datePart}-${code}`;
}

function snapshotAddress(address) {
  const snapshot = {
    fullName: address.fullName,
    phone: address.phone,
    province: address.province,
    district: address.district,
    municipality: address.municipality,
    landmark: address.landmark || '',
    addressLine: address.addressLine,
    postalCode: address.postalCode || '',
  };
  if (address.email) snapshot.email = address.email;
  return snapshot;
}

async function resolveShippingAddress(userId, { addressId, shippingAddress }) {
  if (addressId) {
    const user = await User.findById(userId).lean();
    const saved = (user?.addresses || []).find(
      (address) => String(address._id) === String(addressId),
    );
    if (!saved) throw AppError.notFound('Saved address not found');
    return snapshotAddress(saved);
  }
  return snapshotAddress(shippingAddress);
}

async function releaseOrderStockOnce(orderId) {
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, stockDeducted: true, stockRestored: false },
    { $set: { stockRestored: true } },
    { returnDocument: 'after' },
  );
  if (!claimed) return false;
  await inventoryService.releaseStock(
    claimed.items.map((item) => ({
      productId: item.product,
      sku: item.variantSku,
      quantity: item.quantity,
    })),
  );
  return true;
}

async function createOrderWithRetryNumber(data) {
  let lastError;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop -- retry only on orderNumber collision
      return await Order.create({ ...data, orderNumber: generateOrderNumber() });
    } catch (err) {
      lastError = err;
      const keys = Object.keys(err?.keyPattern || {});
      if (err?.code !== 11000 || !keys.includes('orderNumber')) throw err;
    }
  }
  throw lastError;
}

/** Internal compensation: cancel + optionally fail payment + release stock once. */
async function cancelOrderInternal(orderId, { reason, changedBy, paymentStatus } = {}) {
  const order = await Order.findById(orderId);
  if (!order || order.status === 'CANCELLED') return order;

  const patch = {
    $set: {
      status: 'CANCELLED',
      cancelledAt: new Date(),
      cancellationReason: reason || 'Cancelled',
      ...(paymentStatus ? { paymentStatus } : {}),
    },
    $push: {
      statusHistory: { status: 'CANCELLED', note: reason || '', changedBy: changedBy || null },
    },
  };
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    patch,
    { returnDocument: 'after' },
  );
  if (updated) await releaseOrderStockOnce(order._id);
  return updated;
}

export async function createOrder(userId, input) {
  // Staff (admin/superadmin) accounts manage the store; they never check out
  // as customers — test purchases would pollute revenue/order analytics.
  const actor = await User.findById(userId).select('role').lean();
  if (!actor) throw AppError.notFound('User not found');
  if (actor.role !== 'customer') {
    throw AppError.forbidden(
      'Admin accounts cannot place orders. Please sign in with a customer account to shop.',
    );
  }

  const { items: pricedItems, subtotal } = await pricingService.loadPricedItems(input.items);
  const shippingAddress = await resolveShippingAddress(userId, input);

  let discountAmount = 0;
  let couponDoc = null;
  if (input.couponCode) {
    const validated = await couponService.validateCoupon(input.couponCode, userId, subtotal);
    couponDoc = validated.coupon;
    discountAmount = validated.discountAmount;
  }

  const fee = pricingService.calcDeliveryFee({ subtotal, discountAmount, address: shippingAddress });
  const totalAmount = subtotal - discountAmount + fee.deliveryFee;
  const orderItems = pricedItems.map(({ availableStock, ...item }) => item);

  // 1) Reserve stock atomically per line (compensates internally on failure).
  const reserved = await inventoryService.reserveStock(orderItems);

  // 2) Persist the order. On failure, give the reserved stock back.
  let order;
  try {
    const data = {
      user: userId,
      items: orderItems,
      shippingAddress,
      customerNote: input.customerNote || '',
      subtotal,
      discountAmount,
      deliveryFee: fee.deliveryFee,
      totalAmount,
      coupon: couponDoc?._id || null,
      couponCode: couponDoc?.code || '',
      paymentMethod: input.paymentMethod,
      paymentStatus: 'PENDING',
      stockDeducted: true,
      stockRestored: false,
    };
    if (input.paymentMethod === PAYMENT_METHODS.ESEWA) {
      data.transactionUuid = crypto.randomUUID();
    }
    order = await createOrderWithRetryNumber(data);
  } catch (err) {
    await inventoryService.releaseStock(reserved).catch(() => {});
    throw err;
  }

  // 3) Redeem the coupon atomically; compensate the whole order on failure.
  if (couponDoc) {
    try {
      await couponService.redeemCoupon(couponDoc._id, {
        userId,
        orderId: order._id,
        discountAmount,
      });
    } catch (err) {
      await cancelOrderInternal(order._id, {
        reason: 'Coupon redemption failed at checkout',
        changedBy: userId,
        paymentStatus: 'FAILED',
      }).catch(() => {});
      throw err;
    }
  }

  const plainOrder = order.toObject();
  if (input.paymentMethod === PAYMENT_METHODS.ESEWA) {
    return {
      order: plainOrder,
      payment: {
        ...esewaService.buildSignedPayload({
          totalAmountPaisa: totalAmount,
          transactionUuid: order.transactionUuid,
        }),
        gatewayUrl: env.ESEWA_GATEWAY_URL,
      },
    };
  }
  return { order: plainOrder, payment: null };
}

// --- Customer reads / cancel ------------------------------------------------

function identifierFilter(identifier) {
  return OBJECT_ID_REGEX.test(identifier)
    ? { _id: identifier }
    : { orderNumber: identifier };
}

async function findOrderForUser(userId, identifier) {
  const order = await Order.findOne({ ...identifierFilter(identifier), user: userId });
  if (!order) throw AppError.notFound('Order not found');
  return order;
}

export async function listMyOrders(userId, query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { user: userId };
  if (query.status) filter.status = query.status;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return { orders, pagination: paginationMeta(total, page, limit) };
}

export async function getOrderForUser(userId, identifier) {
  const order = await findOrderForUser(userId, identifier);
  return order.toObject();
}

export async function cancelOrderByCustomer(userId, identifier) {
  const order = await findOrderForUser(userId, identifier);

  if (!['PLACED', 'CONFIRMED'].includes(order.status)) {
    throw AppError.conflict(
      `Order in status ${order.status} can no longer be cancelled online`,
    );
  }
  if (
    order.paymentMethod === PAYMENT_METHODS.ESEWA &&
    order.paymentStatus === 'PAID'
  ) {
    throw AppError.conflict(
      'Paid eSewa orders cannot be cancelled online. Please contact support for a refund.',
    );
  }

  const patch = {
    $set: {
      status: 'CANCELLED',
      cancelledAt: new Date(),
      cancellationReason: 'Cancelled by customer',
      // An abandoned eSewa payment is failed; an unpaid COD order simply
      // remains PENDING (nothing was ever charged).
      ...(order.paymentMethod === PAYMENT_METHODS.ESEWA
        ? { paymentStatus: 'FAILED' }
        : {}),
    },
    $push: {
      statusHistory: {
        status: 'CANCELLED',
        note: 'Cancelled by customer',
        changedBy: userId,
      },
    },
  };
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    patch,
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.conflict('Order status changed concurrently. Please refresh and retry.');
  }
  await releaseOrderStockOnce(order._id);
  return updated.toObject();
}

// --- Admin operations ---------------------------------------------------------

export async function listOrdersAdmin(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = query.from;
    if (query.to) filter.createdAt.$lte = query.to;
  }
  if (query.search) {
    const regex = { $regex: String(query.search).trim(), $options: 'i' };
    const orConditions = [
      { orderNumber: regex },
      { trackingNumber: regex },
      { transactionUuid: regex },
      { esewaTransactionId: regex },
    ];
    const matchingUsers = await User.find({
      $or: [{ name: regex }, { email: regex }],
    })
      .select('_id')
      .lean();
    if (matchingUsers.length > 0) {
      orConditions.push({ user: { $in: matchingUsers.map((user) => user._id) } });
    }
    filter.$or = orConditions;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name email phone')
      .lean(),
    Order.countDocuments(filter),
  ]);
  return { orders, pagination: paginationMeta(total, page, limit) };
}

export async function getOrderAdmin(orderId) {
  const order = await Order.findById(orderId)
    .populate('user', 'name email phone')
    .lean();
  if (!order) throw AppError.notFound('Order not found');
  return order;
}

export async function updateOrderStatus(orderId, { status, courierName, trackingNumber, note }, adminId) {
  const order = await Order.findById(orderId);
  if (!order) throw AppError.notFound('Order not found');

  // Same-status update = courier/tracking correction only.
  if (status === order.status) {
    const patch = { $set: {} };
    if (courierName) patch.$set.courierName = courierName;
    if (trackingNumber) patch.$set.trackingNumber = trackingNumber;
    if (Object.keys(patch.$set).length === 0) return order.toObject();
    const updated = await Order.findOneAndUpdate({ _id: order._id }, patch, {
      returnDocument: 'after',
    });
    return updated.toObject();
  }

  const allowed = ALLOWED_TRANSITIONS[order.status] || [];
  if (!allowed.includes(status)) {
    throw AppError.conflict(
      `Cannot move order from ${order.status} to ${status}`,
    );
  }

  if (status === 'OUT_FOR_DELIVERY') {
    const effectiveCourier = courierName || order.courierName;
    const effectiveTracking = trackingNumber || order.trackingNumber;
    if (!effectiveCourier || !effectiveTracking) {
      throw AppError.badRequest(
        'courierName and trackingNumber are required before dispatch (OUT_FOR_DELIVERY)',
      );
    }
  }

  const wasPaid = order.paymentStatus === 'PAID';
  let historyNote = note || '';
  if (status === 'CANCELLED' && wasPaid) {
    historyNote =
      `${historyNote ? `${historyNote} — ` : ''}` +
      'Refund to be processed manually via the eSewa merchant dashboard; reserved stock released.';
  }

  const patch = {
    $set: {
      status,
      ...(courierName ? { courierName } : {}),
      ...(trackingNumber ? { trackingNumber } : {}),
    },
    $push: {
      statusHistory: { status, note: historyNote, changedBy: adminId },
    },
  };

  if (status === 'DELIVERED') {
    patch.$set.deliveredAt = new Date();
    // Cash is collected at the doorstep: COD becomes paid on delivery.
    if (order.paymentMethod === PAYMENT_METHODS.COD && order.paymentStatus === 'PENDING') {
      patch.$set.paymentStatus = 'PAID';
      patch.$set.paidAt = new Date();
    }
  }
  if (status === 'CANCELLED') {
    patch.$set.cancelledAt = new Date();
    patch.$set.cancellationReason = note || 'Cancelled by admin';
    if (wasPaid) patch.$set.paymentStatus = 'REFUNDED';
    else if (order.paymentMethod === PAYMENT_METHODS.ESEWA) patch.$set.paymentStatus = 'FAILED';
  }

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    patch,
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.conflict('Order was modified concurrently. Please refresh and retry.');
  }

  if (status === 'CANCELLED') await releaseOrderStockOnce(order._id);
  return updated.toObject();
}

// --- eSewa callback / reconciliation -----------------------------------------

async function finalizePaidOrder(order, { gatewayStatus, transactionId }) {
  const patch = {
    $set: {
      paymentStatus: 'PAID',
      paidAt: new Date(),
      esewaGatewayStatus: gatewayStatus || 'COMPLETE',
      ...(transactionId ? { esewaTransactionId: String(transactionId) } : {}),
    },
    $push: {
      statusHistory: {
        status: order.status,
        note: 'eSewa payment verified (callback signature + transaction status API)',
        changedBy: order.user,
      },
    },
  };
  return Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'PENDING' },
    patch,
    { returnDocument: 'after' },
  );
}

async function markEsewaPaymentFailed(order, decoded) {
  const canCancel = ['PLACED', 'CONFIRMED'].includes(order.status);
  const patch = {
    $set: {
      paymentStatus: 'FAILED',
      esewaGatewayStatus: String(decoded.status || 'FAILED').slice(0, 30),
    },
  };
  if (canCancel) {
    patch.$set.status = 'CANCELLED';
    patch.$set.cancelledAt = new Date();
    patch.$set.cancellationReason = 'eSewa payment failed or was cancelled';
    patch.$push = {
      statusHistory: {
        status: 'CANCELLED',
        note: 'eSewa payment failed; reserved stock released',
        changedBy: order.user,
      },
    };
  }
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'PENDING' },
    patch,
    { returnDocument: 'after' },
  );
  if (updated && canCancel) await releaseOrderStockOnce(order._id);
  return updated;
}

/**
 * Handles both eSewa success and failure callbacks (form POST with Base64
 * `data`). Trust chain: decode → verify HMAC signature → amount/uuid match
 * against the stored order → Transaction Status API COMPLETE confirmation.
 * Idempotent: an already-PAID order returns immediately; stock effects are
 * flag-guarded exactly-once.
 */
export async function handleEsewaCallback(rawData) {
  const decoded = esewaService.decodeCallbackData(rawData);
  if (!esewaService.verifyCallbackSignature(decoded)) {
    throw AppError.badRequest('eSewa callback signature verification failed');
  }

  const transactionUuid = decoded.transaction_uuid;
  if (!transactionUuid) {
    throw AppError.badRequest('Missing transaction_uuid in eSewa callback');
  }

  const order = await Order.findOne({ transactionUuid });
  if (!order) throw AppError.notFound('Order not found for eSewa transaction');

  if (paisaFromGatewayAmount(decoded.total_amount) !== order.totalAmount) {
    throw AppError.badRequest('eSewa callback amount does not match the order total');
  }

  if (order.paymentStatus === 'PAID') {
    return { order: order.toObject(), alreadyProcessed: true, paymentComplete: true };
  }

  if (String(decoded.status || '') !== 'COMPLETE') {
    await markEsewaPaymentFailed(order, decoded);
    const fresh = await Order.findById(order._id).lean();
    return { order: fresh, alreadyProcessed: false, paymentComplete: false };
  }

  const statusData = await esewaService.checkTransactionStatus({
    transactionUuid,
    totalAmountPaisa: order.totalAmount,
  });

  if (
    !esewaService.isCompletedTransaction(statusData, {
      transactionUuid,
      totalAmountPaisa: order.totalAmount,
    })
  ) {
    console.warn(
      `eSewa status check did not confirm COMPLETE for order ${order.orderNumber} ` +
        `(gateway status: ${statusData?.status ?? 'unknown'}) — order left PENDING`,
    );
    return {
      order: order.toObject(),
      alreadyProcessed: false,
      paymentComplete: false,
      pendingVerification: true,
    };
  }

  const transactionId =
    decoded.transaction_id ||
    decoded.transaction_code ||
    decoded.ref_id ||
    statusData.transaction_code ||
    statusData.transaction_id ||
    statusData.ref_id;

  const updated = await finalizePaidOrder(order, {
    gatewayStatus: 'COMPLETE',
    transactionId,
  });
  const fresh = await Order.findById(order._id).lean();
  return { order: fresh, alreadyProcessed: !updated, paymentComplete: true };
}

/** Owner-facing reconciliation: re-checks eSewa status for a PENDING order
 * (used by the storefront return page to confirm payment without trusting
 * the browser redirect). */
export async function reconcileEsewaPayment(userId, identifier) {
  const order = await findOrderForUser(userId, identifier);

  if (order.paymentMethod !== PAYMENT_METHODS.ESEWA || order.paymentStatus === 'PAID') {
    return { order: order.toObject(), alreadyProcessed: true, paymentComplete: order.paymentStatus === 'PAID' };
  }
  if (order.paymentStatus !== 'PENDING') {
    return { order: order.toObject(), alreadyProcessed: true, paymentComplete: false };
  }

  const statusData = await esewaService.checkTransactionStatus({
    transactionUuid: order.transactionUuid,
    totalAmountPaisa: order.totalAmount,
  });
  if (
    !esewaService.isCompletedTransaction(statusData, {
      transactionUuid: order.transactionUuid,
      totalAmountPaisa: order.totalAmount,
    })
  ) {
    return {
      order: order.toObject(),
      alreadyProcessed: false,
      paymentComplete: false,
      pendingVerification: true,
    };
  }

  const transactionId =
    statusData.transaction_code || statusData.transaction_id || statusData.ref_id;
  await finalizePaidOrder(order, { gatewayStatus: 'COMPLETE', transactionId });
  const fresh = await Order.findById(order._id).lean();
  return { order: fresh, alreadyProcessed: false, paymentComplete: true };
}

export const orderService = {
  createOrder,
  listMyOrders,
  getOrderForUser,
  cancelOrderByCustomer,
  listOrdersAdmin,
  getOrderAdmin,
  updateOrderStatus,
  handleEsewaCallback,
  reconcileEsewaPayment,
};
export default orderService;
