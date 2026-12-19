import { cn } from '@/lib/cn';
import type { OrderStatus, PaymentStatus } from '@/types/api';

const ORDER_STATUS_STYLES: Record<OrderStatus, { label: string; classes: string }> = {
  PLACED: { label: 'Order Placed', classes: 'border-amber-200 bg-amber-50 text-amber-800' },
  CONFIRMED: { label: 'Confirmed', classes: 'border-sky-200 bg-sky-50 text-sky-800' },
  PACKED: { label: 'Packed', classes: 'border-indigo-200 bg-indigo-50 text-indigo-800' },
  OUT_FOR_DELIVERY: { label: 'Out for Delivery', classes: 'border-blue-200 bg-blue-50 text-blue-800' },
  DELIVERED: { label: 'Delivered', classes: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  CANCELLED: { label: 'Cancelled', classes: 'border-rose-200 bg-rose-50 text-rose-800' },
};

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, { label: string; classes: string }> = {
  PENDING: { label: 'Payment Pending', classes: 'border-amber-200 bg-amber-50 text-amber-800' },
  PAID: { label: 'Paid', classes: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  FAILED: { label: 'Payment Failed', classes: 'border-rose-200 bg-rose-50 text-rose-800' },
  REFUNDED: { label: 'Refunded', classes: 'border-violet-200 bg-violet-50 text-violet-800' },
};

function Pill({ classes, label }: { classes: string; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide whitespace-nowrap',
        classes,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  const style = ORDER_STATUS_STYLES[status];
  return <Pill classes={style.classes} label={style.label} />;
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const style = PAYMENT_STATUS_STYLES[status];
  return <Pill classes={style.classes} label={style.label} />;
}

export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_STYLES[status].label;
}
