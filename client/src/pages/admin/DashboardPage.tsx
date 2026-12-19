import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  Clock,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { OrderStatusPill } from '@/components/ui/StatusPill';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { getDashboard } from '@/services/admin.service';
import { formatDate, formatNPR } from '@/utils/format';

const RANGES = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: '12m', label: '12M' },
] as const;

export function AdminDashboardPage() {
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('30d');

  const dashboardQuery = useQuery({
    queryKey: ['admin', 'dashboard', range],
    queryFn: () => getDashboard(range),
  });
  const data = dashboardQuery.data;

  const chartData = useMemo(
    () =>
      (data?.trend ?? []).map((point) => ({
        ...point,
        revenueNpr: point.revenue / 100,
      })),
    [data],
  );

  const kpiCards = data
    ? [
        {
          label: 'Total Revenue',
          value: formatNPR(data.kpis.totalRevenue),
          sub: 'Paid orders only',
          Icon: Banknote,
          tint: 'bg-indigo-50 text-admin-indigo',
        },
        {
          label: 'Total Orders',
          value: data.kpis.totalOrders.toLocaleString('en-US'),
          sub: 'All time',
          Icon: ShoppingBag,
          tint: 'bg-sky-50 text-sky-600',
        },
        {
          label: 'Active Customers',
          value: data.kpis.activeCustomers.toLocaleString('en-US'),
          sub: 'Not blocked',
          Icon: Users,
          tint: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Pending Orders',
          value: data.kpis.pendingOrders.toLocaleString('en-US'),
          sub: 'Awaiting confirmation',
          Icon: Clock,
          tint: 'bg-amber-50 text-amber-600',
        },
        {
          label: 'Low-Stock Alerts',
          value: data.kpis.lowStockCount.toLocaleString('en-US'),
          sub: 'Variants at ≤ 5 units',
          Icon: AlertTriangle,
          tint: 'bg-rose-50 text-rose-600',
        },
        {
          label: 'Avg. Order Value',
          value: formatNPR(data.kpis.averageOrderValue),
          sub: 'Revenue ÷ orders',
          Icon: TrendingUp,
          tint: 'bg-violet-50 text-violet-600',
        },
      ]
    : [];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.22em] text-admin-indigo uppercase">Overview</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Revenue, orders and inventory health at a glance.
          </p>
        </div>
        <div className="flex rounded-full border border-slate-200 bg-white p-1" role="tablist" aria-label="Trend range">
          {RANGES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={range === option.value}
              onClick={() => setRange(option.value)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-bold transition',
                range === option.value
                  ? 'bg-admin-indigo text-white shadow-sm'
                  : 'text-slate-500 hover:text-charcoal',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {dashboardQuery.isLoading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-32 w-full rounded-2xl bg-white" />
          ))}
        </div>
      ) : dashboardQuery.isError ? (
        <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-10 text-center text-sm text-rose-700">
          Dashboard data could not be loaded. Please refresh the page.
        </div>
      ) : data ? (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {kpiCards.map(({ label, value, sub, Icon, tint }) => (
              <div key={label} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">{label}</p>
                    <p className="mt-1.5 font-display text-[28px] leading-none font-bold text-slate-900">
                      {value}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">{sub}</p>
                  </div>
                  <span className={cn('rounded-xl p-3 transition-transform duration-300 group-hover:scale-110', tint)}>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Trend chart */}
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-label="Revenue and orders trend">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">Revenue &amp; Orders</h2>
                <p className="text-xs text-slate-400">
                  {range === '12m' ? 'Monthly, last 12 months' : `Daily, last ${range.replace('d', '')} days`} ·
                  area = revenue (Rs.), bars = orders
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-admin-indigo" aria-hidden /> Revenue
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" aria-hidden /> Orders
                </span>
              </div>
            </div>
            <div className="mt-5 h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3E4A6B" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="#3E4A6B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                    minTickGap={24}
                  />
                  <YAxis
                    yAxisId="revenue"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => (value >= 1000 ? `${Math.round(value / 1000)}k` : `${value}`)}
                    width={44}
                  />
                  <YAxis
                    yAxisId="orders"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    width={36}
                  />
                  <Tooltip
                    formatter={(value, name) => {
                      if (name === 'Revenue') return [formatNPR(Number(value) * 100), 'Revenue'];
                      return [value, name];
                    }}
                    labelFormatter={(label) => String(label)}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 10px 30px rgba(15,23,42,0.08)',
                      fontSize: 13,
                    }}
                  />
                  <Bar
                    yAxisId="orders"
                    dataKey="orders"
                    name="Orders"
                    fill="#D9C7A7"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                  <Area
                    yAxisId="revenue"
                    type="monotone"
                    dataKey="revenueNpr"
                    name="Revenue"
                    stroke="#3E4A6B"
                    strokeWidth={2.5}
                    fill="url(#revenueGradient)"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
            {/* Recent orders */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Recent orders">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="font-display text-xl font-semibold text-slate-900">Recent Orders</h2>
                <Link to="/admin/orders" className="text-xs font-bold tracking-wide text-admin-indigo uppercase hover:underline">
                  View all
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] tracking-wider text-slate-400 uppercase">
                      <th className="px-5 py-3 font-bold">Order</th>
                      <th className="px-5 py-3 font-bold">Customer</th>
                      <th className="px-5 py-3 font-bold">Status</th>
                      <th className="px-5 py-3 text-right font-bold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((order) => {
                      const customer =
                        typeof order.user === 'object' ? order.user : null;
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
                          <td className="px-5 py-3.5">
                            <OrderStatusPill status={order.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold text-slate-800">
                            {formatNPR(order.totalAmount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {data.recentOrders.length === 0 && (
                  <p className="px-5 py-10 text-center text-sm text-slate-400">No orders yet.</p>
                )}
              </div>
            </section>

            {/* Low stock */}
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Low stock alerts">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-900">
                  <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden /> Low Stock
                </h2>
                <p className="text-xs text-slate-400">Variants at 5 units or fewer — restock soon.</p>
              </div>
              <ul className="divide-y divide-slate-50">
                {data.lowStock.map((row) => (
                  <li key={`${row.productId}-${row.sku}`} className="flex items-center gap-3 px-5 py-3.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-slate-200"
                      style={{ backgroundColor: row.colorHex }}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-800">{row.name}</span>
                      <span className="block truncate text-xs text-slate-400">
                        {row.sku} · Size {row.size} · {row.colorName}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[11px] font-bold',
                        row.stock === 0 ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700',
                      )}
                    >
                      {row.stock === 0 ? 'Out of stock' : `${row.stock} left`}
                    </span>
                    <Link
                      to={`/admin/products/${row.productId}/edit`}
                      aria-label={`Edit ${row.name}`}
                      className="rounded-full p-2 text-slate-400 transition hover:bg-indigo-50 hover:text-admin-indigo"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </li>
                ))}
                {data.lowStock.length === 0 && (
                  <li className="px-5 py-10 text-center text-sm text-slate-400">
                    All variants are comfortably stocked.
                  </li>
                )}
              </ul>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default AdminDashboardPage;
