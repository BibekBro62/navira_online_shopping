import Order from '../models/Order.model.js';
import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';
import { revokeAllUserSessions } from './token.service.js';

/**
 * Admin customer management: list/search with per-customer order aggregates,
 * customer detail with order history, and block/unblock (blocking revokes
 * every refresh session immediately; access tokens die on next request via
 * the protect middleware's live DB check).
 */

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function summariseOrders(orders) {
  const paid = orders.filter((order) => order.paymentStatus === 'PAID');
  return {
    orderCount: orders.length,
    totalSpent: paid.reduce((sum, order) => sum + order.totalAmount, 0),
    lastOrderAt: orders.length ? orders[0].createdAt : null,
  };
}

export async function listCustomersAdmin(query) {
  const { page, limit, skip } = parsePagination(query);
  const match = { role: 'customer' };
  if (query.blocked !== undefined) match.isBlocked = query.blocked;
  if (query.search) {
    const regex = { $regex: escapeRegExp(query.search), $options: 'i' };
    match.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const facet = await User.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        customers: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: 'orders',
              localField: '_id',
              foreignField: 'user',
              as: '_orders',
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  const total = facet[0]?.total[0]?.count ?? 0;
  const customers = (facet[0]?.customers ?? []).map((customer) => {
    const { _orders: orders, password, ...rest } = customer;
    return { ...rest, ...summariseOrders(orders) };
  });

  return { customers, pagination: paginationMeta(total, page, limit) };
}

export async function getCustomerAdmin(customerId) {
  const customer = await User.findOne({ _id: customerId, role: 'customer' })
    .select('-password -__v')
    .lean();
  if (!customer) throw AppError.notFound('Customer not found');

  const recentOrders = await Order.find({ user: customerId })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  const [statsAgg] = await Order.aggregate([
    { $match: { user: customer._id, paymentStatus: 'PAID' } },
    { $group: { _id: null, totalSpent: { $sum: '$totalAmount' } } },
  ]);
  const orderCount = await Order.countDocuments({ user: customerId });

  return {
    customer,
    stats: {
      orderCount,
      totalSpent: statsAgg?.totalSpent ?? 0,
      lastOrderAt: recentOrders[0]?.createdAt ?? null,
    },
    recentOrders,
  };
}

export async function setCustomerBlocked(customerId, isBlocked) {
  const customer = await User.findById(customerId);
  if (!customer) throw AppError.notFound('Customer not found');
  if (customer.role !== 'customer') {
    throw AppError.badRequest('Only customer accounts can be blocked or unblocked here');
  }
  if (customer.isBlocked === isBlocked) {
    return customer.toObject();
  }

  customer.isBlocked = isBlocked;
  await customer.save();

  if (isBlocked) {
    await revokeAllUserSessions(customer._id);
  }
  const updated = customer.toObject();
  delete updated.password;
  return updated;
}

export const customerService = {
  listCustomersAdmin,
  getCustomerAdmin,
  setCustomerBlocked,
};
export default customerService;
