import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderStatusPill, PaymentStatusPill } from '@/components/ui/StatusPill';
import { cn } from '@/lib/cn';
import { adminListOrders } from '@/services/admin.service';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@/types/api';
import { formatDate, formatNPR } from '@/utils/format';

const STATUS_OPTIONS: (OrderStatus | '')[] = [
  '',
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];
const PAYMENT_METHOD_OPTIONS: (PaymentMethod | '')[] = ['', 'ESEWA', 'COD'];
const PAYMENT_STATUS_OPTIONS: (PaymentStatus | '')[] = ['', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];

export function PaymentMethodChip({ method }: { method: PaymentMethod }) {
  return method === 'ESEWA' ? (
    <span className="rounded-md bg-esewa px-2 py-0.5 text-[11px] font-extrabold text-white">eSewa</span>
  ) : (
    <span className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] font-bold text-slate-600">
      COD
    </span>
  );
}

const selectClasses =
  'rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold shadow-sm outline-none focus:border-admin-indigo';

export function AdminOrdersPage() {
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', { status, paymentMethod, paymentStatus, search, page }],
    queryFn: () =>
      adminListOrders({
        status: status || undefined,
        paymentMethod: paymentMethod || undefined,
        paymentStatus: paymentStatus || undefined,
        search: search || undefined,
        page,
        limit: 20,
      }),
  });
  const orders = ordersQuery.data?.orders ?? [];
  const pagination = ordersQuery.data?.pagination;

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.22em] text-admin-indigo uppercase">Fulfilment</p>
      <h1 className="mt-1 font-display text-4xl font-semibold text-slate-900">Orders &amp; Delivery</h1>
      <p className="mt-1 text-sm text-slate-500">
        Filter by payment method or status, inspect eSewa transactions, and move orders through delivery.
      </p>

      <form onSubmit={submitSearch} className="mt-7 flex flex-wrap gap-3">
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search order #, tracking, customer…"
          aria-label="Search orders"
          className="min-w-56 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo sm:max-w-sm"
        />
        <select value={status} onChange={(event) => { setStatus(event.target.value as OrderStatus | ''); setPage(1); }} aria-label="Filter by order status" className={selectClasses}>
          {STATUS_OPTIONS.map((option) => (
            <option key={option || 'all-status'} value={option}>{option || 'All statuses'}</option>
          ))}
        </select>
        <select value={paymentMethod} onChange={(event) => { setPaymentMethod(event.target.value as PaymentMethod | ''); setPage(1); }} aria-label="Filter by payment method" className={selectClasses}>
          {PAYMENT_METHOD_OPTIONS.map((option) => (
            <option key={option || 'all-methods'} value={option}>{option || 'All methods'}</option>
          ))}
        </select>
        <select value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value as PaymentStatus | ''); setPage(1); }} aria-label="Filter by payment status" className={selectClasses}>
          {PAYMENT_STATUS_OPTIONS.map((option) => (
            <option key={option || 'all-payments'} value={option}>{option || 'All payments'}</option>
          ))}
        </select>
        <Button type="submit" className="bg-admin-indigo hover:bg-admin-indigo-deep">Search</Button>
      </form>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Orders list">
        {ordersQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-slate-400">
            No orders match these filters yet.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-admin-canvas text-[11px] tracking-wider text-slate-400 uppercase">
                    <th className="px-5 py-3.5 font-bold">Order</th>
                    <th className="px-5 py-3.5 font-bold">Customer</th>
                    <th className="px-5 py-3.5 font-bold">Items</th>
                    <th className="px-5 py-3.5 font-bold">Payment</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const customer = typeof order.user === 'object' ? order.user : null;
                    return (
                      <tr key={order._id} className="border-b border-slate-50 last:border-0 hover:bg-admin-canvas">
                        <td className="px-5 py-3.5">
                          <Link to={`/admin/orders/${order._id}`} className="font-bold text-slate-800 hover:text-admin-indigo">
                            {order.orderNumber}
                          </Link>
                          <span className="block text-xs text-slate-400">{formatDate(order.createdAt)}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="block font-semibold text-slate-700">{customer?.name ?? '—'}</span>
                          <span className="block text-xs text-slate-400">{customer?.email ?? ''}</span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
                          <span className="block max-w-44 truncate text-xs text-slate-400">
                            {order.items.map((item) => item.productName).join(', ')}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <PaymentMethodChip method={order.paymentMethod} />
                            <PaymentStatusPill status={order.paymentStatus} />
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <OrderStatusPill status={order.status} />
                          {order.trackingNumber && (
                            <span className="mt-1 block font-mono text-[11px] text-slate-400">
                              {order.courierName ? `${order.courierName} · ` : ''}{order.trackingNumber}
                            </span>
                          )}
                        </td>
                        <td className={cn('px-5 py-3.5 text-right font-bold text-slate-800')}>
                          {formatNPR(order.totalAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                <p className="text-sm text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} · {pagination.total} orders
                </p>
                <div className="flex gap-2">
                  <button type="button" disabled={!pagination.hasPrevPage} onClick={() => setPage(page - 1)} className="rounded-full border border-slate-200 bg-white p-2.5 transition hover:border-slate-400 disabled:opacity-30" aria-label="Previous page">
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  </button>
                  <button type="button" disabled={!pagination.hasNextPage} onClick={() => setPage(page + 1)} className="rounded-full border border-slate-200 bg-white p-2.5 transition hover:border-slate-400 disabled:opacity-30" aria-label="Next page">
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default AdminOrdersPage;
