import api, { unwrap } from '@/lib/axios';
import type {
  CheckoutRequest,
  CheckoutResponse,
  Order,
  Pagination,
  PaymentStatusResult,
} from '@/types/api';

export async function createOrder(payload: CheckoutRequest): Promise<CheckoutResponse> {
  return unwrap<CheckoutResponse>(api.post('/orders', payload));
}

export async function listMyOrders(params: {
  status?: string;
  page?: number;
  limit?: number;
} = {}): Promise<{ orders: Order[]; pagination: Pagination }> {
  return unwrap(api.get('/orders/me', { params }));
}

export async function getOrder(identifier: string): Promise<Order> {
  const { order } = await unwrap<{ order: Order }>(
    api.get(`/orders/${encodeURIComponent(identifier)}`),
  );
  return order;
}

export async function cancelOrder(identifier: string): Promise<Order> {
  const { order } = await unwrap<{ order: Order }>(
    api.post(`/orders/${encodeURIComponent(identifier)}/cancel`),
  );
  return order;
}

export async function getPaymentStatus(identifier: string): Promise<PaymentStatusResult> {
  return unwrap<PaymentStatusResult>(
    api.get(`/orders/${encodeURIComponent(identifier)}/payment-status`),
  );
}
