import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, PackageSearch } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderStatusPill, PaymentStatusPill } from '@/components/ui/StatusPill';
import { cn } from '@/lib/cn';
import { listMyOrders } from '@/services/order.service';
import type { OrderStatus } from '@/types/api';
import { formatDate, formatNPR } from '@/utils/format';

const FILTERS: { value: OrderStatus | ''; label: string }[] = [
  { value: '', label: 'All Orders' },
  { value: 'PLACED', label: 'Placed' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'OUT_FOR_DELIVERY', label: 'On the Way' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function OrdersPage() {
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ['orders', 'mine', status, page],
    queryFn: () => listMyOrders({ status: status || undefined, page, limit: 10 }),
  });

  const orders = ordersQuery.data?.orders ?? [];
  const pagination = ordersQuery.data?.pagination;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">Tracking</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-charcoal">My Orders</h1>
      <p className="mt-2 text-sm text-fog">
        Live status from our studio to your doorstep — including courier tracking when dispatched.
      </p>

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter orders">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            role="tab"
            aria-selected={status === filter.value}
            onClick={() => {
              setStatus(filter.value);
              setPage(1);
            }}
            className={cn(
              'rounded-full border px-4 py-2 text-sm font-semibold transition',
              status === filter.value
                ? 'border-charcoal bg-charcoal text-alabaster'
                : 'border-line bg-white hover:border-charcoal',
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-4">
        {ordersQuery.isLoading ? (
          <>
            <Skeleton className="h-32 w-full rounded-3xl" />
            <Skeleton className="h-32 w-full rounded-3xl" />
            <Skeleton className="h-32 w-full rounded-3xl" />
          </>
        ) : ordersQuery.isError ? (
          <div className="rounded-3xl border border-line bg-white px-6 py-14 text-center">
            <p className="font-display text-2xl font-semibold">We could not load your orders</p>
            <p className="mt-1 text-sm text-fog">Please try again in a moment.</p>
            <Button variant="outline" className="mt-5" onClick={() => void ordersQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line px-6 py-16 text-center">
            <PackageSearch className="mx-auto h-10 w-10 text-fog" aria-hidden />
            <p className="mt-4 font-display text-2xl font-semibold">No orders yet in this view</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-fog">
              {status
                ? 'Try a different status filter, or start a new order.'
                : 'Your first order will appear here with live tracking.'}
            </p>
            <Link to="/shop" className="mt-6 inline-block">
              <Button>Start Shopping</Button>
            </Link>
          </div>
        ) : (
          orders.map((order) => (
            <Link
              key={order._id}
              to={`/orders/${order._id}`}
              className={cn(
                'group flex flex-col gap-4 rounded-3xl border border-line bg-white p-5 transition hover:border-charcoal/30 hover:shadow-lg sm:flex-row sm:items-center',
                order.status === 'CANCELLED' && 'opacity-70',
              )}
            >
              <div className="flex shrink-0 items-center">
                {order.items.slice(0, 3).map((item, index) => (
                  <img
                    key={`${item.variantSku}-${index}`}
                    src={item.imageUrl}
                    alt=""
                    loading="lazy"
                    className={cn(
                      'h-16 w-14 rounded-xl border-2 border-white object-cover shadow-sm',
                      index > 0 && '-ml-5',
                    )}
                  />
                ))}
                {order.items.length > 3 && (
                  <span className="-ml-5 flex h-16 w-14 items-center justify-center rounded-xl border-2 border-white bg-charcoal text-sm font-bold text-white shadow-sm">
                    +{order.items.length - 3}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold text-charcoal group-hover:text-rust">
                  {order.orderNumber}
                </p>
                <p className="truncate text-sm text-fog">
                  {order.items.map((item) => item.productName).join(', ')} ·{' '}
                  {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
                </p>
                <p className="mt-0.5 text-xs text-fog">Placed {formatDate(order.createdAt)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                <span className="font-display text-lg font-bold text-charcoal">
                  {formatNPR(order.totalAmount)}
                </span>
                <span className="flex gap-1.5">
                  <OrderStatusPill status={order.status} />
                  <PaymentStatusPill status={order.paymentStatus} />
                </span>
              </div>
            </Link>
          ))
        )}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Orders pagination">
          <button
            type="button"
            disabled={!pagination.hasPrevPage}
            onClick={() => setPage(page - 1)}
            className="rounded-full border border-line bg-white p-2.5 transition hover:border-charcoal disabled:opacity-30"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <span className="text-sm font-semibold">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage(page + 1)}
            className="rounded-full border border-line bg-white p-2.5 transition hover:border-charcoal disabled:opacity-30"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </nav>
      )}
    </div>
  );
}

export default OrdersPage;
