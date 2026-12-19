import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, ChevronLeft, ChevronRight, Eye, LockOpen } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { adminListCustomers, setCustomerBlocked } from '@/services/admin.service';
import { formatDate, formatNPR } from '@/utils/format';

export function AdminCustomersPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [blockedFilter, setBlockedFilter] = useState<'' | 'false' | 'true'>('');
  const [page, setPage] = useState(1);
  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);

  const customersQuery = useQuery({
    queryKey: ['admin', 'customers', { search, blockedFilter, page }],
    queryFn: () =>
      adminListCustomers({
        search: search || undefined,
        blocked: blockedFilter === '' ? undefined : blockedFilter === 'true',
        page,
        limit: 20,
      }),
  });
  const customers = customersQuery.data?.customers ?? [];
  const pagination = customersQuery.data?.pagination;

  const blockMutation = useMutation({
    mutationFn: ({ id, isBlocked }: { id: string; isBlocked: boolean }) =>
      setCustomerBlocked(id, isBlocked),
    onSuccess: (_data, variables) => {
      toast.success(variables.isBlocked ? 'Customer blocked — all sessions revoked' : 'Customer unblocked');
      setConfirmBlockId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.22em] text-admin-indigo uppercase">People</p>
      <h1 className="mt-1 font-display text-4xl font-semibold text-slate-900">Customers</h1>
      <p className="mt-1 text-sm text-slate-500">Order history, lifetime spend and account access control.</p>

      <form onSubmit={submitSearch} className="mt-7 flex flex-wrap gap-3">
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search name, email or phone…"
          aria-label="Search customers"
          className="min-w-56 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo sm:max-w-sm"
        />
        <select
          value={blockedFilter}
          onChange={(event) => { setBlockedFilter(event.target.value as '' | 'false' | 'true'); setPage(1); }}
          aria-label="Filter by account status"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold shadow-sm outline-none focus:border-admin-indigo"
        >
          <option value="">All customers</option>
          <option value="false">Active</option>
          <option value="true">Blocked</option>
        </select>
        <Button type="submit" className="bg-admin-indigo hover:bg-admin-indigo-deep">Search</Button>
      </form>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Customer list">
        {customersQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : customers.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-slate-400">No customers match this search.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-admin-canvas text-[11px] tracking-wider text-slate-400 uppercase">
                    <th className="px-5 py-3.5 font-bold">Customer</th>
                    <th className="px-5 py-3.5 font-bold">Phone</th>
                    <th className="px-5 py-3.5 font-bold">Orders</th>
                    <th className="px-5 py-3.5 font-bold">Total Spent</th>
                    <th className="px-5 py-3.5 font-bold">Joined</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => {
                    const confirming = confirmBlockId === customer._id;
                    return (
                      <tr key={customer._id} className="border-b border-slate-50 last:border-0 hover:bg-admin-canvas">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 font-display font-bold text-admin-indigo" aria-hidden>
                              {customer.name.charAt(0).toUpperCase()}
                            </span>
                            <span className="min-w-0">
                              <Link to={`/admin/customers/${customer._id}`} className="block truncate font-bold text-slate-800 hover:text-admin-indigo">
                                {customer.name}
                              </Link>
                              <span className="block truncate text-xs text-slate-400">{customer.email}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{customer.phone ?? '—'}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-700">{customer.orderCount}</td>
                        <td className="px-5 py-3.5 font-bold text-slate-800">{formatNPR(customer.totalSpent)}</td>
                        <td className="px-5 py-3.5 text-slate-500">{formatDate(customer.createdAt)}</td>
                        <td className="px-5 py-3.5">
                          <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold', customer.isBlocked ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700')}>
                            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                            {customer.isBlocked ? 'Blocked' : 'Active'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/admin/customers/${customer._id}`}
                              aria-label={`View ${customer.name}`}
                              className="rounded-full p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-admin-indigo"
                            >
                              <Eye className="h-[18px] w-[18px]" aria-hidden />
                            </Link>
                            {customer.isBlocked ? (
                              <button
                                type="button"
                                disabled={blockMutation.isPending}
                                onClick={() => blockMutation.mutate({ id: customer._id, isBlocked: false })}
                                className="flex items-center gap-1.5 rounded-full border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-40"
                              >
                                <LockOpen className="h-3.5 w-3.5" aria-hidden /> Unblock
                              </button>
                            ) : confirming ? (
                              <>
                                <button
                                  type="button"
                                  disabled={blockMutation.isPending}
                                  onClick={() => blockMutation.mutate({ id: customer._id, isBlocked: true })}
                                  className="rounded-full bg-sale px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sale/90 disabled:opacity-40"
                                >
                                  Confirm Block
                                </button>
                                <button type="button" onClick={() => setConfirmBlockId(null)} className="rounded-full px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100">
                                  Keep
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmBlockId(customer._id)}
                                className="flex items-center gap-1.5 rounded-full border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                              >
                                <Ban className="h-3.5 w-3.5" aria-hidden /> Block
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                <p className="text-sm text-slate-500">Page {pagination.page} of {pagination.totalPages} · {pagination.total} customers</p>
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

export default AdminCustomersPage;
