import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, LockOpen, MapPin, ShoppingBag, Star } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderStatusPill, PaymentStatusPill } from '@/components/ui/StatusPill';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { adminGetCustomer, setCustomerBlocked } from '@/services/admin.service';
import { formatDate, formatNPR } from '@/utils/format';
import { PaymentMethodChip } from '@/pages/admin/OrdersPage';

export function AdminCustomerDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [confirmingBlock, setConfirmingBlock] = useState(false);

  const customerQuery = useQuery({
    queryKey: ['admin', 'customer', id],
    queryFn: () => adminGetCustomer(id),
    enabled: Boolean(id),
  });
  const data = customerQuery.data;

  const blockMutation = useMutation({
    mutationFn: (isBlocked: boolean) => setCustomerBlocked(id, isBlocked),
    onSuccess: (_data, isBlocked) => {
      toast.success(isBlocked ? 'Customer blocked — all sessions revoked' : 'Customer unblocked');
      setConfirmingBlock(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'customer', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (customerQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (customerQuery.isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center text-sm text-rose-700">
        Customer not found.{' '}
        <Link to="/admin/customers" className="font-bold underline">Back to customers</Link>
      </div>
    );
  }

  const { customer, stats, recentOrders } = data;

  return (
    <div>
      <Link to="/admin/customers" className="flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-admin-indigo">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to customers
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-admin-indigo font-display text-2xl font-bold text-white" aria-hidden>
            {customer.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <h1 className="font-display text-4xl font-semibold text-slate-900">{customer.name}</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {customer.email}
              {customer.phone ? ` · ${customer.phone}` : ''} · Member since {formatDate(customer.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold', customer.isBlocked ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700')}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
            {customer.isBlocked ? 'Blocked' : 'Active'}
          </span>
          {customer.isBlocked ? (
            <Button size="sm" variant="outline" className="border-emerald-300 text-emerald-700 hover:bg-emerald-50" loading={blockMutation.isPending} onClick={() => blockMutation.mutate(false)}>
              <LockOpen className="h-4 w-4" aria-hidden /> Unblock
            </Button>
          ) : confirmingBlock ? (
            <>
              <Button size="sm" className="bg-sale hover:bg-sale/90" loading={blockMutation.isPending} onClick={() => blockMutation.mutate(true)}>
                Confirm Block
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmingBlock(false)}>Keep Active</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" className="border-rose-300 text-rose-700 hover:bg-rose-50" onClick={() => setConfirmingBlock(true)}>
              <Ban className="h-4 w-4" aria-hidden /> Block Account
            </Button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Total Orders', value: String(stats.orderCount) },
          { label: 'Lifetime Spend', value: formatNPR(stats.totalSpent) },
          { label: 'Last Order', value: stats.lastOrderAt ? formatDate(stats.lastOrderAt) : '—' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold tracking-wider text-slate-400 uppercase">{stat.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Saved addresses">
          <h2 className="font-display text-xl font-semibold text-slate-900">Saved Addresses</h2>
          <div className="mt-4 space-y-3">
            {customer.addresses.map((address) => (
              <div key={address._id} className="rounded-xl bg-admin-canvas p-4 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-bold text-slate-800">
                  <MapPin className="h-4 w-4 text-admin-indigo" aria-hidden />
                  {address.label || 'Address'} — {address.fullName}
                  {address.isDefault && (
                    <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <Star className="h-3 w-3 fill-emerald-600 text-emerald-600" aria-hidden /> DEFAULT
                    </span>
                  )}
                </p>
                <p className="mt-1 text-slate-500">
                  {address.addressLine}
                  {address.landmark ? ` (near ${address.landmark})` : ''}, {address.municipality},{' '}
                  {address.district}, {address.province} · {address.phone}
                </p>
              </div>
            ))}
            {customer.addresses.length === 0 && (
              <p className="py-6 text-center text-sm text-slate-400">No saved addresses on file.</p>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Recent orders">
          <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
            <ShoppingBag className="h-5 w-5 text-admin-indigo" aria-hidden />
            <h2 className="font-display text-xl font-semibold text-slate-900">Recent Orders</h2>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-400">This customer has not ordered yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-admin-canvas text-[11px] tracking-wider text-slate-400 uppercase">
                    <th className="px-5 py-3 font-bold">Order</th>
                    <th className="px-5 py-3 font-bold">Payment</th>
                    <th className="px-5 py-3 font-bold">Status</th>
                    <th className="px-5 py-3 text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order._id} className="border-b border-slate-50 last:border-0 hover:bg-admin-canvas">
                      <td className="px-5 py-3.5">
                        <Link to={`/admin/orders/${order._id}`} className="font-bold text-slate-800 hover:text-admin-indigo">
                          {order.orderNumber}
                        </Link>
                        <span className="block text-xs text-slate-400">{formatDate(order.createdAt)}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <PaymentMethodChip method={order.paymentMethod} />
                          <PaymentStatusPill status={order.paymentStatus} />
                        </span>
                      </td>
                      <td className="px-5 py-3.5"><OrderStatusPill status={order.status} /></td>
                      <td className="px-5 py-3.5 text-right font-bold text-slate-800">{formatNPR(order.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default AdminCustomerDetailPage;
