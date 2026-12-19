import api, { unwrap } from '@/lib/axios';
import type { Order, Pagination, Product } from '@/types/api';
import type {
  AdminCustomer,
  AdminReview,
  Coupon,
  CustomerDetailData,
  DashboardData,
  LowStockRow,
} from '@/types/admin';

export async function getDashboard(range = '30d'): Promise<DashboardData> {
  return unwrap<DashboardData>(api.get('/admin/dashboard', { params: { range } }));
}

// ── Products ───────────────────────────────────────────────────────────────────

export async function adminListProducts(params: {
  search?: string;
  isActive?: boolean;
  featured?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{ products: Product[]; pagination: Pagination }> {
  return unwrap(api.get('/products/admin', { params }));
}

export async function adminGetProduct(productId: string): Promise<Product> {
  const { product } = await unwrap<{ product: Product }>(api.get(`/products/admin/${productId}`));
  return product;
}

export async function createProduct(formData: FormData): Promise<Product> {
  const { product } = await unwrap<{ product: Product }>(
    api.post('/products', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  );
  return product;
}

export async function updateProduct(productId: string, formData: FormData): Promise<Product> {
  const { product } = await unwrap<{ product: Product }>(
    api.patch(`/products/${productId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  );
  return product;
}

export async function archiveProduct(productId: string): Promise<Product> {
  const { product } = await unwrap<{ product: Product }>(api.delete(`/products/${productId}`));
  return product;
}

/** Partial update helper (toggles featured/active without re-uploading). */
export async function patchProductFields(
  productId: string,
  fields: Record<string, unknown>,
): Promise<Product> {
  const formData = new FormData();
  formData.append('payload', JSON.stringify(fields));
  return updateProduct(productId, formData);
}

export async function getLowStock(limit = 20): Promise<LowStockRow[]> {
  const { lowStock } = await unwrap<{ lowStock: LowStockRow[] }>(
    api.get('/admin/products/low-stock', { params: { limit } }),
  );
  return lowStock;
}

// ── Orders ─────────────────────────────────────────────────────────────────────

export async function adminListOrders(params: {
  status?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  search?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{ orders: Order[]; pagination: Pagination }> {
  return unwrap(api.get('/admin/orders', { params }));
}

export async function adminGetOrder(orderId: string): Promise<Order> {
  const { order } = await unwrap<{ order: Order }>(api.get(`/admin/orders/${orderId}`));
  return order;
}

export async function adminUpdateOrderStatus(
  orderId: string,
  payload: { status: string; courierName?: string; trackingNumber?: string; note?: string },
): Promise<Order> {
  const { order } = await unwrap<{ order: Order }>(
    api.patch(`/admin/orders/${orderId}/status`, payload),
  );
  return order;
}

// ── Customers ──────────────────────────────────────────────────────────────────

export async function adminListCustomers(params: {
  search?: string;
  blocked?: boolean;
  page?: number;
  limit?: number;
} = {}): Promise<{ customers: AdminCustomer[]; pagination: Pagination }> {
  return unwrap(api.get('/admin/customers', { params }));
}

export async function adminGetCustomer(customerId: string): Promise<CustomerDetailData> {
  return unwrap<CustomerDetailData>(api.get(`/admin/customers/${customerId}`));
}

export async function setCustomerBlocked(
  customerId: string,
  isBlocked: boolean,
): Promise<void> {
  await api.patch(`/admin/customers/${customerId}/block`, { isBlocked });
}

// ── Coupons ────────────────────────────────────────────────────────────────────

export async function adminListCoupons(params: {
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{ coupons: Coupon[]; pagination: Pagination }> {
  return unwrap(api.get('/admin/coupons', { params }));
}

export async function createCoupon(payload: Record<string, unknown>): Promise<Coupon> {
  const { coupon } = await unwrap<{ coupon: Coupon }>(api.post('/admin/coupons', payload));
  return coupon;
}

export async function updateCoupon(id: string, payload: Record<string, unknown>): Promise<Coupon> {
  const { coupon } = await unwrap<{ coupon: Coupon }>(api.patch(`/admin/coupons/${id}`, payload));
  return coupon;
}

export async function deactivateCoupon(id: string): Promise<Coupon> {
  const { coupon } = await unwrap<{ coupon: Coupon }>(api.delete(`/admin/coupons/${id}`));
  return coupon;
}

// ── Reviews ────────────────────────────────────────────────────────────────────

export async function adminListReviews(params: {
  isVisible?: boolean;
  page?: number;
  limit?: number;
} = {}): Promise<{ reviews: AdminReview[]; pagination: Pagination }> {
  return unwrap(api.get('/admin/reviews', { params }));
}

export async function setReviewVisibility(reviewId: string, isVisible: boolean): Promise<void> {
  await api.patch(`/admin/reviews/${reviewId}/visibility`, { isVisible });
}
