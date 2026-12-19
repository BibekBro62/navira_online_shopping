import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Check,
  CircleCheck,
  ClipboardList,
  ChevronRight,
  Copy,
  MapPin,
  Package,
  PackageCheck,
  Printer,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderStatusPill, PaymentStatusPill, orderStatusLabel } from '@/components/ui/StatusPill';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getApiErrorMessage } from '@/lib/axios';
import { gsap } from '@/lib/gsap';
import { cn } from '@/lib/cn';
import { cancelOrder, getOrder } from '@/services/order.service';
import type { OrderStatus } from '@/types/api';
import { formatDate, formatNPR } from '@/utils/format';

const STEPS: { key: OrderStatus; label: string; Icon: typeof Package }[] = [
  { key: 'PLACED', label: 'Order Placed', Icon: ClipboardList },
  { key: 'CONFIRMED', label: 'Confirmed', Icon: CircleCheck },
  { key: 'PACKED', label: 'Packed', Icon: Package },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', Icon: Truck },
  { key: 'DELIVERED', label: 'Delivered', Icon: PackageCheck },
];

function TrackingStepper({ status }: { status: OrderStatus }) {
  const reducedMotion = useReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);
  const currentIndex = STEPS.findIndex((step) => step.key === status);
  const cancelled = status === 'CANCELLED';
  const progress = cancelled || currentIndex < 0 ? 0 : currentIndex / (STEPS.length - 1);

  useEffect(() => {
    if (!barRef.current || reducedMotion || cancelled) return;
    gsap.fromTo(
      barRef.current,
      { scaleX: 0 },
      { scaleX: Math.max(progress, 0.001), duration: 1.1, ease: 'power3.out' },
    );
  }, [progress, reducedMotion, cancelled]);

  if (cancelled) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-800">
        <Ban className="h-5 w-5 shrink-0" aria-hidden />
        <p className="text-sm font-semibold">
          This order was cancelled. Reserved stock has been returned to the shelf.
        </p>
      </div>
    );
  }

  return (
    <div aria-label={`Order progress: ${orderStatusLabel(status)}`}>
      <div className="relative mx-2">
        <div className="absolute top-5 right-0 left-0 h-1 rounded-full bg-charcoal/10" aria-hidden />
        <div
          ref={barRef}
          className="absolute top-5 left-0 h-1 w-full origin-left rounded-full bg-rust"
          style={{ transform: reducedMotion ? `scaleX(${progress})` : undefined }}
          aria-hidden
        />
        <ol className="relative flex justify-between">
          {STEPS.map((step, index) => {
            const done = index < currentIndex;
            const current = index === currentIndex;
            return (
              <li key={step.key} className="flex w-16 flex-col items-center text-center sm:w-24">
                <span
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors',
                    done || current
                      ? 'border-rust bg-rust text-white'
                      : 'border-line bg-white text-fog',
                  )}
                  aria-current={current ? 'step' : undefined}
                >
                  {done ? <Check className="h-5 w-5" aria-hidden /> : <step.Icon className="h-5 w-5" aria-hidden />}
                </span>
                <span
                  className={cn(
                    'mt-2 text-[11px] leading-tight font-semibold sm:text-xs',
                    current ? 'text-rust' : done ? 'text-charcoal' : 'text-fog',
                  )}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export function OrderDetailPage() {
  const { identifier = '' } = useParams();
  const queryClient = useQueryClient();
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const orderQuery = useQuery({
    queryKey: ['order', identifier],
    queryFn: () => getOrder(identifier),
    enabled: Boolean(identifier),
  });
  const order = orderQuery.data;

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(identifier),
    onSuccess: () => {
      toast.success('Order cancelled — stock has been released');
      setConfirmingCancel(false);
      void queryClient.invalidateQueries({ queryKey: ['order', identifier] });
      void queryClient.invalidateQueries({ queryKey: ['orders', 'mine'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (orderQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-36 w-full rounded-3xl" />
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (orderQuery.isError || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl font-semibold">Order not found</h1>
        <p className="mt-3 text-fog">We could not find this order under your account.</p>
        <Link to="/orders" className="mt-8 inline-block">
          <Button>View My Orders</Button>
        </Link>
      </div>
    );
  }

  const canCancel =
    (order.status === 'PLACED' || order.status === 'CONFIRMED') &&
    !(order.paymentMethod === 'ESEWA' && order.paymentStatus === 'PAID');

  const copyTracking = async () => {
    try {
      await navigator.clipboard.writeText(order.trackingNumber);
      toast.success('Tracking number copied');
    } catch {
      toast.error('Could not copy — please note it manually');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">Order</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-charcoal">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-fog">Placed on {formatDate(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OrderStatusPill status={order.status} />
          <PaymentStatusPill status={order.paymentStatus} />
        </div>
      </header>

      <div className="mt-9 rounded-3xl border border-line bg-white p-6 sm:p-8">
        <TrackingStepper status={order.status} />
        {order.courierName && order.trackingNumber && order.status !== 'CANCELLED' && (
          <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-5 text-sm">
            <Truck className="h-5 w-5 text-rust" aria-hidden />
            <p>
              <span className="text-fog">Courier:</span>{' '}
              <strong className="text-charcoal">{order.courierName}</strong>
            </p>
            <p className="flex items-center gap-2">
              <span className="text-fog">Tracking:</span>{' '}
              <code className="rounded-lg bg-cream px-2.5 py-1 font-mono text-[13px] font-bold text-charcoal">
                {order.trackingNumber}
              </code>
              <button
                type="button"
                onClick={() => void copyTracking()}
                aria-label="Copy tracking number"
                className="rounded-full p-1.5 transition hover:bg-charcoal/5 hover:text-rust"
              >
                <Copy className="h-4 w-4" aria-hidden />
              </button>
            </p>
          </div>
        )}
        {order.status === 'DELIVERED' && order.deliveredAt && (
          <p className="mt-4 text-sm text-emerald-700">
            Delivered on {formatDate(order.deliveredAt)}
            {order.paymentMethod === 'COD' ? ' — payment collected by courier.' : '.'}
          </p>
        )}
        {order.cancellationReason && order.status === 'CANCELLED' && (
          <p className="mt-2 text-sm text-fog">Reason: {order.cancellationReason}</p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-3xl border border-line bg-white p-6" aria-label="Order items">
            <h2 className="font-display text-xl font-semibold">Items</h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.variantSku} className="group flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <Link
                    to={`/product/${item.product}`}
                    className="flex min-w-0 flex-1 items-center gap-4"
                    aria-label={`View ${item.productName}`}
                  >
                    <img
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                      className="h-20 w-16 shrink-0 rounded-xl object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-charcoal transition-colors group-hover:text-rust">
                        {item.productName}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-fog">
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-line"
                          style={{ backgroundColor: item.colorHex }}
                          aria-hidden
                        />
                        {item.colorName} · Size {item.size} · Qty {item.quantity}
                      </p>
                      <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-fog transition-colors group-hover:text-rust">
                        View product
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </span>
                    </div>
                  </Link>
                  <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                    <div>
                      <p className="font-bold text-charcoal">{formatNPR(item.lineTotal)}</p>
                      <p className="text-xs text-fog">{formatNPR(item.unitPrice)} each</p>
                    </div>
                    {order.status === 'DELIVERED' && (
                      <Link
                        to={`/product/${item.product}#reviews`}
                        className="text-xs font-bold text-rust underline-offset-2 hover:underline"
                      >
                        Write a review
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Timeline */}
          {order.statusHistory.length > 0 && (
            <section className="rounded-3xl border border-line bg-white p-6" aria-label="Order timeline">
              <h2 className="font-display text-xl font-semibold">Timeline</h2>
              <ol className="mt-5 space-y-5">
                {[...order.statusHistory].reverse().map((entry, index) => (
                  <li key={index} className="relative flex gap-4 pl-1">
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream text-rust">
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-charcoal">{orderStatusLabel(entry.status)}</p>
                      <p className="text-xs text-fog">{formatDate(entry.changedAt)}</p>
                      {entry.note && <p className="mt-1 text-sm text-charcoal/75">{entry.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <div className="space-y-6">
          {/* Pricing */}
          <section className="rounded-3xl border border-line bg-white p-6" aria-label="Order summary">
            <h2 className="font-display text-xl font-semibold">Summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-fog">Subtotal</dt>
                <dd className="font-semibold">{formatNPR(order.subtotal)}</dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>
                    Discount{order.couponCode ? ` (${order.couponCode})` : ''}
                  </dt>
                  <dd className="font-semibold">−{formatNPR(order.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-fog">Delivery</dt>
                <dd className="font-semibold">
                  {order.deliveryFee === 0 ? (
                    <span className="text-emerald-700">FREE</span>
                  ) : (
                    formatNPR(order.deliveryFee)
                  )}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-bold">Total</dt>
                <dd className="font-display text-xl font-bold text-charcoal">
                  {formatNPR(order.totalAmount)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Payment */}
          <section className="rounded-3xl border border-line bg-white p-6" aria-label="Payment details">
            <h2 className="font-display text-xl font-semibold">Payment</h2>
            <div className="mt-4 space-y-3 text-sm">
              <p className="flex items-center justify-between">
                <span className="text-fog">Method</span>
                {order.paymentMethod === 'ESEWA' ? (
                  <span className="rounded-md bg-esewa px-2.5 py-1 text-[11px] font-extrabold text-white">
                    eSewa
                  </span>
                ) : (
                  <span className="rounded-md border border-line px-2.5 py-1 text-[11px] font-bold">
                    Cash on Delivery
                  </span>
                )}
              </p>
              <p className="flex items-center justify-between">
                <span className="text-fog">Status</span>
                <PaymentStatusPill status={order.paymentStatus} />
              </p>
              {order.esewaTransactionId && (
                <p className="flex items-center justify-between gap-2">
                  <span className="text-fog">eSewa txn</span>
                  <code className="truncate font-mono text-xs font-bold">{order.esewaTransactionId}</code>
                </p>
              )}
              {order.paidAt && (
                <p className="flex items-center justify-between">
                  <span className="text-fog">Paid on</span>
                  <span className="font-semibold">{formatDate(order.paidAt)}</span>
                </p>
              )}
              {order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING' && (
                <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
                  Please keep <strong>{formatNPR(order.totalAmount)}</strong> ready in cash when
                  your parcel arrives.
                </p>
              )}
            </div>
          </section>

          {/* Address */}
          <section className="rounded-3xl border border-line bg-white p-6" aria-label="Delivery address">
            <h2 className="font-display text-xl font-semibold">Delivery Address</h2>
            <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-charcoal/85">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rust" aria-hidden />
              <span>
                <strong>{order.shippingAddress.fullName}</strong> · {order.shippingAddress.phone}
                <br />
                {order.shippingAddress.addressLine}
                {order.shippingAddress.landmark ? ` (near ${order.shippingAddress.landmark})` : ''}
                <br />
                {order.shippingAddress.municipality}, {order.shippingAddress.district},{' '}
                {order.shippingAddress.province}
                {order.shippingAddress.postalCode ? ` ${order.shippingAddress.postalCode}` : ''}
              </span>
            </p>
          </section>

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden /> Print Invoice
            </Button>
            {canCancel &&
              (confirmingCancel ? (
                <>
                  <Button
                    className="bg-sale hover:bg-sale/90"
                    loading={cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate()}
                  >
                    Confirm Cancel
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmingCancel(false)}>
                    Keep Order
                  </Button>
                </>
              ) : (
                <Button variant="outline" className="border-sale/40 text-sale hover:border-sale hover:bg-sale hover:text-white" onClick={() => setConfirmingCancel(true)}>
                  Cancel Order
                </Button>
              ))}
          </div>
          <Link to="/orders" className="inline-block text-sm font-bold text-charcoal underline-offset-4 hover:text-rust hover:underline">
            ← Back to all orders
          </Link>
        </div>
      </div>
    </div>
  );
}

export default OrderDetailPage;
