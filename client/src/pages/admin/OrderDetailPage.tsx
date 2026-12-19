import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Copy, Printer, Truck } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderStatusPill, PaymentStatusPill, orderStatusLabel } from '@/components/ui/StatusPill';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { adminGetOrder, adminUpdateOrderStatus } from '@/services/admin.service';
import type { OrderStatus } from '@/types/api';
import { formatDate, formatNPR } from '@/utils/format';
import { PaymentMethodChip } from '@/pages/admin/OrdersPage';

const ALL_STATUSES: OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

const ALLOWED_TARGETS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

const inputClasses =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo';

export function AdminOrderDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();

  const orderQuery = useQuery({
    queryKey: ['admin', 'order', id],
    queryFn: () => adminGetOrder(id),
    enabled: Boolean(id),
  });
  const order = orderQuery.data;

  const [targetStatus, setTargetStatus] = useState<OrderStatus>('CONFIRMED');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!order) return;
    const next = ALLOWED_TARGETS[order.status]?.[0];
    if (next) setTargetStatus(next);
    setCourierName(order.courierName || '');
    setTrackingNumber(order.trackingNumber || '');
  }, [order?._id, order?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const statusMutation = useMutation({
    mutationFn: () =>
      adminUpdateOrderStatus(id, {
        status: targetStatus,
        courierName: courierName.trim() || undefined,
        trackingNumber: trackingNumber.trim() || undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: (updated) => {
      toast.success(`Order moved to ${orderStatusLabel(updated.status)}`);
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'order', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const submitStatus = (event: FormEvent) => {
    event.preventDefault();
    if (targetStatus === 'OUT_FOR_DELIVERY' && (!courierName.trim() || !trackingNumber.trim())) {
      toast.error('Courier name and tracking number are required before dispatch');
      return;
    }
    statusMutation.mutate();
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Could not copy automatically');
    }
  };

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (orderQuery.isError || !order) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center text-sm text-rose-700">
        Order not found.{' '}
        <Link to="/admin/orders" className="font-bold underline">Back to orders</Link>
      </div>
    );
  }

  const customer = typeof order.user === 'object' ? order.user : null;
  const allowedTargets = ALLOWED_TARGETS[order.status] ?? [];

  return (
    <div>
      <Link to="/admin/orders" className="flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-admin-indigo">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to orders
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-slate-900">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Placed {formatDate(order.createdAt)} · {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OrderStatusPill status={order.status} />
          <PaymentStatusPill status={order.paymentStatus} />
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Print Invoice
          </Button>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Order items">
            <h2 className="font-display text-xl font-semibold text-slate-900">Items</h2>
            <ul className="mt-4 divide-y divide-slate-100">
              {order.items.map((item) => (
                <li key={item.variantSku} className="group flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <Link
                    to={`/admin/products/${item.product}/edit`}
                    className="flex min-w-0 flex-1 items-center gap-4"
                    aria-label={`Edit ${item.productName}`}
                  >
                    <img src={item.imageUrl} alt="" loading="lazy" className="h-20 w-16 shrink-0 rounded-xl object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800 transition-colors group-hover:text-admin-indigo">{item.productName}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                        <span className="inline-block h-3 w-3 rounded-full border border-slate-200" style={{ backgroundColor: item.colorHex }} aria-hidden />
                        {item.colorName} · Size {item.size} · Qty {item.quantity}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{item.variantSku}</p>
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-slate-400 transition-colors group-hover:text-admin-indigo">
                        Edit product
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </span>
                    </div>
                  </Link>
                  <div className="shrink-0 text-right">
                    <p className="font-bold text-slate-800">{formatNPR(item.lineTotal)}</p>
                    <p className="text-xs text-slate-400">{formatNPR(item.unitPrice)} each</p>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-semibold">{formatNPR(order.subtotal)}</dd></div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                  <dd className="font-semibold">−{formatNPR(order.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">Delivery</dt>
                <dd className="font-semibold">{order.deliveryFee === 0 ? 'FREE' : formatNPR(order.deliveryFee)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
                <dt className="font-bold">Total</dt>
                <dd className="font-display text-xl font-bold text-slate-900">{formatNPR(order.totalAmount)}</dd>
              </div>
            </dl>
          </section>

          {/* Payment inspection */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Payment inspection">
            <h2 className="font-display text-xl font-semibold text-slate-900">Payment Inspection</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Method</dt>
                <dd><PaymentMethodChip method={order.paymentMethod} /></dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd><PaymentStatusPill status={order.paymentStatus} /></dd>
              </div>
              {order.transactionUuid && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-slate-500">Transaction UUID</dt>
                  <dd className="flex min-w-0 items-center gap-1.5">
                    <code className="truncate rounded-lg bg-admin-canvas px-2 py-1 font-mono text-[11px] font-bold text-slate-700">{order.transactionUuid}</code>
                    <button type="button" onClick={() => void copyText(order.transactionUuid!, 'UUID')} aria-label="Copy transaction UUID" className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-admin-indigo">
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </dd>
                </div>
              )}
              {order.esewaTransactionId && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-slate-500">eSewa Transaction</dt>
                  <dd className="flex min-w-0 items-center gap-1.5">
                    <code className="truncate rounded-lg bg-admin-canvas px-2 py-1 font-mono text-[11px] font-bold text-slate-700">{order.esewaTransactionId}</code>
                    <button type="button" onClick={() => void copyText(order.esewaTransactionId!, 'Transaction ID')} aria-label="Copy eSewa transaction ID" className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-admin-indigo">
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </dd>
                </div>
              )}
              {order.paidAt && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Paid on</dt>
                  <dd className="font-semibold">{formatDate(order.paidAt)}</dd>
                </div>
              )}
              {order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING' && (
                <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
                  Cash of <strong>{formatNPR(order.totalAmount)}</strong> is collected by the courier on delivery (status flips to PAID automatically).
                </p>
              )}
              {order.paymentStatus === 'REFUNDED' && (
                <p className="rounded-xl bg-violet-50 px-3.5 py-2.5 text-xs leading-relaxed text-violet-800">
                  This order was cancelled after payment. Process the refund from the eSewa merchant dashboard, then it is complete.
                </p>
              )}
            </dl>
          </section>
        </div>

        <div className="space-y-6">
          {/* Status update */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Update delivery status">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-900">
              <Truck className="h-5 w-5 text-admin-indigo" aria-hidden /> Delivery Status
            </h2>
            {allowedTargets.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                This order is in a terminal state ({orderStatusLabel(order.status)}) and cannot move further.
              </p>
            ) : (
              <form onSubmit={submitStatus} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="target-status" className="block text-xs font-semibold tracking-wide text-charcoal uppercase">
                    Move to
                  </label>
                  <select
                    id="target-status"
                    value={targetStatus}
                    onChange={(event) => setTargetStatus(event.target.value as OrderStatus)}
                    className={inputClasses}
                  >
                    {ALL_STATUSES.filter((status) => status !== order.status).map((status) => (
                      <option key={status} value={status} disabled={!allowedTargets.includes(status)}>
                        {orderStatusLabel(status)}
                        {!allowedTargets.includes(status) ? ' (not allowed from current status)' : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-400">
                    Allowed from {orderStatusLabel(order.status)}: {allowedTargets.map(orderStatusLabel).join(', ')}.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="courier-name" className="block text-xs font-semibold tracking-wide text-charcoal uppercase">
                    Courier {targetStatus === 'OUT_FOR_DELIVERY' && <span className="text-sale">*</span>}
                  </label>
                  <input id="courier-name" value={courierName} onChange={(event) => setCourierName(event.target.value)} placeholder="e.g. Pathao, eCom" className={inputClasses} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="tracking-number" className="block text-xs font-semibold tracking-wide text-charcoal uppercase">
                    Tracking number {targetStatus === 'OUT_FOR_DELIVERY' && <span className="text-sale">*</span>}
                  </label>
                  <input id="tracking-number" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} placeholder="e.g. PTH-123456" className={cn(inputClasses, 'font-mono')} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="status-note" className="block text-xs font-semibold tracking-wide text-charcoal uppercase">
                    Note (optional)
                  </label>
                  <textarea id="status-note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={500} placeholder="Visible in the customer's timeline" className={cn(inputClasses, 'resize-none')} />
                </div>
                <Button type="submit" loading={statusMutation.isPending} className="w-full bg-admin-indigo hover:bg-admin-indigo-deep">
                  Update Status
                </Button>
              </form>
            )}
          </section>

          {/* Customer + address */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Customer and delivery address">
            <h2 className="font-display text-xl font-semibold text-slate-900">Customer &amp; Address</h2>
            <div className="mt-3 text-sm leading-relaxed">
              <p className="font-bold text-slate-800">{customer?.name ?? '—'}</p>
              <p className="text-slate-500">{customer?.email ?? ''}</p>
              <p className="mt-3 text-slate-700">
                <span className="font-bold">{order.shippingAddress.fullName}</span> · {order.shippingAddress.phone}
              </p>
              <p className="text-slate-500">
                {order.shippingAddress.addressLine}
                {order.shippingAddress.landmark ? ` (near ${order.shippingAddress.landmark})` : ''}
                <br />
                {order.shippingAddress.municipality}, {order.shippingAddress.district},{' '}
                {order.shippingAddress.province}
                {order.shippingAddress.postalCode ? ` ${order.shippingAddress.postalCode}` : ''}
              </p>
              {order.customerNote && (
                <p className="mt-3 rounded-xl bg-admin-canvas px-3.5 py-2.5 text-xs text-slate-600">
                  Customer note: “{order.customerNote}”
                </p>
              )}
            </div>
          </section>

          {/* Timeline */}
          {order.statusHistory.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Status timeline">
              <h2 className="font-display text-xl font-semibold text-slate-900">Timeline</h2>
              <ol className="mt-4 space-y-4">
                {[...order.statusHistory].reverse().map((entry, index) => (
                  <li key={index} className="text-sm">
                    <p className="font-bold text-slate-800">{orderStatusLabel(entry.status)}</p>
                    <p className="text-xs text-slate-400">{formatDate(entry.changedAt)}</p>
                    {entry.note && <p className="mt-0.5 text-slate-600">{entry.note}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminOrderDetailPage;
