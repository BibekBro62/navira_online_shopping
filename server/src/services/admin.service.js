import { LOW_STOCK_THRESHOLD } from '../constants/enums.js';
import Order from '../models/Order.model.js';
import Product from '../models/Product.model.js';
import User from '../models/User.model.js';
import productService from './product.service.js';

/**
 * Admin dashboard analytics. Revenue counts PAID orders only (COD flips to
 * PAID on delivery, eSewa on verified callback) — REFUNDED orders are
 * excluded from revenue. All series are continuous (missing days/months are
 * zero-filled in JS) so charts never have gaps.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90 };

function utcDayKey(date) {
  return date.toISOString().slice(0, 10);
}

function dayLabel(key) {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function monthLabel(key) {
  return new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

async function buildKpis() {
  const [revenueAgg, totalOrders, activeCustomers, pendingOrders, lowStockAgg] =
    await Promise.all([
      Order.aggregate([
        { $match: { paymentStatus: 'PAID' } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
      Order.countDocuments({}),
      User.countDocuments({ role: 'customer', isBlocked: false }),
      Order.countDocuments({ status: 'PLACED' }),
      Product.aggregate([
        { $match: { isActive: true } },
        { $unwind: '$variants' },
        {
          $match: {
            'variants.isActive': true,
            'variants.stock': { $lte: LOW_STOCK_THRESHOLD },
          },
        },
        { $group: { _id: null, count: { $sum: 1 } } },
      ]),
    ]);

  const totalRevenue = revenueAgg[0]?.total ?? 0;
  return {
    totalRevenue,
    totalOrders,
    activeCustomers,
    pendingOrders,
    lowStockCount: lowStockAgg[0]?.count ?? 0,
    averageOrderValue: totalOrders > 0 ? Math.round(totalRevenue / Math.max(1, totalOrders)) : 0,
  };
}

async function dailyTrend(days) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - (days - 1) * DAY_MS);

  const [revenueRows, orderRows] = await Promise.all([
    Order.aggregate([
      { $match: { paymentStatus: 'PAID', paidAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt' } },
          revenue: { $sum: '$totalAmount' },
        },
      },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
        },
      },
    ]),
  ]);

  const revenueByDay = new Map(revenueRows.map((row) => [row._id, row.revenue]));
  const ordersByDay = new Map(orderRows.map((row) => [row._id, row.orders]));

  const series = [];
  for (let offset = 0; offset < days; offset += 1) {
    const key = utcDayKey(new Date(start.getTime() + offset * DAY_MS));
    series.push({
      date: key,
      label: dayLabel(key),
      revenue: revenueByDay.get(key) ?? 0,
      orders: ordersByDay.get(key) ?? 0,
    });
  }
  return series;
}

async function monthlyTrend(months = 12) {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));

  const [revenueRows, orderRows] = await Promise.all([
    Order.aggregate([
      { $match: { paymentStatus: 'PAID', paidAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } },
          revenue: { $sum: '$totalAmount' },
        },
      },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          orders: { $sum: 1 },
        },
      },
    ]),
  ]);

  const revenueByMonth = new Map(revenueRows.map((row) => [row._id, row.revenue]));
  const ordersByMonth = new Map(orderRows.map((row) => [row._id, row.orders]));

  const series = [];
  for (let offset = 0; offset < months; offset += 1) {
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1));
    const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`;
    series.push({
      date: key,
      label: monthLabel(key),
      revenue: revenueByMonth.get(key) ?? 0,
      orders: ordersByMonth.get(key) ?? 0,
    });
  }
  return series;
}

export async function getDashboard(range = '30d') {
  const [kpis, trend, recentOrders, lowStock] = await Promise.all([
    buildKpis(),
    range === '12m' ? monthlyTrend(12) : dailyTrend(RANGE_DAYS[range] ?? 30),
    Order.find().sort({ createdAt: -1 }).limit(8).populate('user', 'name email').lean(),
    productService.listLowStockProducts(10),
  ]);
  return { kpis, trend, recentOrders, lowStock, range };
}

export const adminService = { getDashboard };
export default adminService;
