import type { Order, Pagination, User } from '@/types/api';

export interface DashboardKpis {
  totalRevenue: number;
  totalOrders: number;
  activeCustomers: number;
  pendingOrders: number;
  lowStockCount: number;
  averageOrderValue: number;
}

export interface TrendPoint {
  date: string;
  label: string;
  revenue: number; // paisa
  orders: number;
}

export interface LowStockRow {
  productId: string;
  name: string;
  slug: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
}

export interface DashboardData {
  kpis: DashboardKpis;
  trend: TrendPoint[];
  recentOrders: Order[];
  lowStock: LowStockRow[];
  range: string;
}

export interface AdminCustomer extends User {
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface CustomerDetailData {
  customer: User;
  stats: { orderCount: number; totalSpent: number; lastOrderAt: string | null };
  recentOrders: Order[];
}

export type CouponDiscountType = 'PERCENTAGE' | 'FLAT';

export interface Coupon {
  _id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number; // percent (1–90) or paisa for FLAT
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReview {
  _id: string;
  product: string | { _id: string; name: string; slug: string };
  user: string | { _id: string; name: string; email: string };
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  isVisible: boolean;
  createdAt: string;
}

export interface AdminListResult<T> {
  items: T[];
  pagination: Pagination;
}
