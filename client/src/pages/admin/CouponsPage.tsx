import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Power, TicketPercent } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import {
  adminListCoupons,
  createCoupon,
  deactivateCoupon,
  updateCoupon,
} from '@/services/admin.service';
import type { Coupon, CouponDiscountType } from '@/types/admin';
import { formatDate, formatNPR } from '@/utils/format';

interface CouponFormState {
  code: string;
  description: string;
  discountType: CouponDiscountType;
  /** Percent for PERCENTAGE, NPR amount for FLAT. */
  discountValue: string;
  minOrderNpr: string;
  maxDiscountNpr: string;
  startsAt: string;
  expiresAt: string;
  usageLimit: string;
  perUserLimit: string;
  isActive: boolean;
}

function toLocalInputValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function emptyForm(): CouponFormState {
  const now = new Date();
  return {
    code: '',
    description: '',
    discountType: 'PERCENTAGE',
    discountValue: '',
    minOrderNpr: '',
    maxDiscountNpr: '',
    startsAt: toLocalInputValue(now),
    expiresAt: toLocalInputValue(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)),
    usageLimit: '',
    perUserLimit: '1',
    isActive: true,
  };
}

function formFromCoupon(coupon: Coupon): CouponFormState {
  return {
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountType === 'FLAT' ? String(coupon.discountValue / 100) : String(coupon.discountValue),
    minOrderNpr: coupon.minOrderAmount ? String(coupon.minOrderAmount / 100) : '',
    maxDiscountNpr: coupon.maxDiscountAmount ? String(coupon.maxDiscountAmount / 100) : '',
    startsAt: toLocalInputValue(new Date(coupon.startsAt)),
    expiresAt: toLocalInputValue(new Date(coupon.expiresAt)),
    usageLimit: coupon.usageLimit ? String(coupon.usageLimit) : '',
    perUserLimit: String(coupon.perUserLimit),
    isActive: coupon.isActive,
  };
}

const inputClasses =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold tracking-wide text-charcoal uppercase">{label}</span>
      {children}
    </div>
  );
}

export function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponFormState>(emptyForm());
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('');

  const couponsQuery = useQuery({
    queryKey: ['admin', 'coupons', { search, activeFilter }],
    queryFn: () =>
      adminListCoupons({
        search: search || undefined,
        isActive: activeFilter === '' ? undefined : activeFilter === 'true',
        limit: 50,
      }),
  });
  const coupons = couponsQuery.data?.coupons ?? [];

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });

  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      editingId ? updateCoupon(editingId, payload) : createCoupon(payload),
    onSuccess: () => {
      toast.success(editingId ? 'Coupon updated' : 'Coupon created');
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm());
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (coupon: Coupon) =>
      coupon.isActive ? deactivateCoupon(coupon._id) : updateCoupon(coupon._id, { isActive: true }),
    onSuccess: (_data, coupon) => {
      toast.success(coupon.isActive ? 'Coupon deactivated' : 'Coupon activated');
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openEdit = (coupon: Coupon) => {
    setEditingId(coupon._id);
    setForm(formFromCoupon(coupon));
    setShowForm(true);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const setField = <Key extends keyof CouponFormState>(key: Key, value: CouponFormState[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const code = form.code.trim().toUpperCase();
    const rawDiscount = Number.parseFloat(form.discountValue);
    if (!code) return toast.error('Coupon code is required');
    if (!Number.isFinite(rawDiscount) || rawDiscount <= 0) return toast.error('Enter a discount value');
    if (!form.expiresAt) return toast.error('Expiry date is required');
    if (form.discountType === 'PERCENTAGE' && rawDiscount > 90) {
      return toast.error('Percentage discounts are capped at 90%');
    }

    const payload: Record<string, unknown> = {
      code,
      description: form.description.trim() || undefined,
      discountType: form.discountType,
      discountValue:
        form.discountType === 'FLAT' ? Math.round(rawDiscount * 100) : Math.round(rawDiscount),
      minOrderAmount: form.minOrderNpr ? Math.round(Number.parseFloat(form.minOrderNpr) * 100) : 0,
      maxDiscountAmount: form.maxDiscountNpr
        ? Math.round(Number.parseFloat(form.maxDiscountNpr) * 100)
        : null,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
      expiresAt: new Date(form.expiresAt).toISOString(),
      usageLimit: form.usageLimit ? Number.parseInt(form.usageLimit, 10) : null,
      perUserLimit: Math.max(1, Number.parseInt(form.perUserLimit, 10) || 1),
      isActive: form.isActive,
    };
    saveMutation.mutate(payload);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.22em] text-admin-indigo uppercase">Promotions</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-slate-900">Coupons</h1>
          <p className="mt-1 text-sm text-slate-500">Percentage and flat discounts with caps, windows and usage limits.</p>
        </div>
        <Button onClick={openCreate} className="bg-admin-indigo hover:bg-admin-indigo-deep">
          <Plus className="h-4 w-4" aria-hidden /> New Coupon
        </Button>
      </div>

      {showForm && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="mt-7 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          noValidate
        >
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-slate-900">
            <TicketPercent className="h-5 w-5 text-admin-indigo" aria-hidden />
            {editingId ? 'Edit Coupon' : 'Create Coupon'}
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Code">
              <input value={form.code} onChange={(e) => setField('code', e.target.value.toUpperCase())} placeholder="SUMMER10" maxLength={40} className={cn(inputClasses, 'font-mono uppercase')} />
            </Field>
            <Field label="Description (optional)">
              <input value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="Season sale" className={inputClasses} />
            </Field>
            <Field label="Discount type">
              <select value={form.discountType} onChange={(e) => setField('discountType', e.target.value as CouponDiscountType)} className={inputClasses}>
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Flat amount (Rs.)</option>
              </select>
            </Field>
            <Field label={form.discountType === 'FLAT' ? 'Amount (Rs.)' : 'Percent (1–90)'}>
              <input value={form.discountValue} onChange={(e) => setField('discountValue', e.target.value)} inputMode="decimal" placeholder={form.discountType === 'FLAT' ? '500' : '10'} className={inputClasses} />
            </Field>
            <Field label="Max discount cap (Rs., optional)">
              <input value={form.maxDiscountNpr} onChange={(e) => setField('maxDiscountNpr', e.target.value)} inputMode="decimal" placeholder="No cap" className={inputClasses} />
            </Field>
            <Field label="Minimum order (Rs.)">
              <input value={form.minOrderNpr} onChange={(e) => setField('minOrderNpr', e.target.value)} inputMode="decimal" placeholder="0 = none" className={inputClasses} />
            </Field>
            <Field label="Starts at">
              <input type="datetime-local" value={form.startsAt} onChange={(e) => setField('startsAt', e.target.value)} className={inputClasses} />
            </Field>
            <Field label="Expires at">
              <input type="datetime-local" value={form.expiresAt} onChange={(e) => setField('expiresAt', e.target.value)} className={inputClasses} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Global limit (blank = ∞)">
                <input value={form.usageLimit} onChange={(e) => setField('usageLimit', e.target.value)} inputMode="numeric" placeholder="∞" className={inputClasses} />
              </Field>
              <Field label="Per customer">
                <input value={form.perUserLimit} onChange={(e) => setField('perUserLimit', e.target.value)} inputMode="numeric" className={inputClasses} />
              </Field>
            </div>
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-charcoal">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setField('isActive', e.target.checked)} className="h-4.5 w-4.5 accent-admin-indigo" />
            Active
          </label>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="submit" loading={saveMutation.isPending} className="bg-admin-indigo hover:bg-admin-indigo-deep">
              {editingId ? 'Save Coupon' : 'Create Coupon'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setShowForm(false); setEditingId(null); }}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      <form onSubmit={submitSearch} className="mt-7 flex flex-wrap gap-3">
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by code…"
          aria-label="Search coupons"
          className="min-w-48 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo sm:max-w-xs"
        />
        <select value={activeFilter} onChange={(event) => setActiveFilter(event.target.value as '' | 'true' | 'false')} aria-label="Filter by status" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold shadow-sm outline-none focus:border-admin-indigo">
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        <Button type="submit" className="bg-admin-indigo hover:bg-admin-indigo-deep">Search</Button>
      </form>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Coupon list">
        {couponsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : coupons.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-slate-400">
            No coupons yet — create the first promotion above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-admin-canvas text-[11px] tracking-wider text-slate-400 uppercase">
                  <th className="px-5 py-3.5 font-bold">Code</th>
                  <th className="px-5 py-3.5 font-bold">Discount</th>
                  <th className="px-5 py-3.5 font-bold">Min. Order</th>
                  <th className="px-5 py-3.5 font-bold">Window</th>
                  <th className="px-5 py-3.5 font-bold">Usage</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => {
                  const expired = new Date(coupon.expiresAt).getTime() < Date.now();
                  return (
                    <tr key={coupon._id} className="border-b border-slate-50 last:border-0 hover:bg-admin-canvas">
                      <td className="px-5 py-3.5">
                        <span className="font-mono font-extrabold tracking-wide text-slate-800">{coupon.code}</span>
                        {coupon.description && (
                          <span className="block text-xs text-slate-400">{coupon.description}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-700">
                        {coupon.discountType === 'PERCENTAGE'
                          ? `${coupon.discountValue}%${coupon.maxDiscountAmount ? ` (max ${formatNPR(coupon.maxDiscountAmount)})` : ''}`
                          : formatNPR(coupon.discountValue)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {coupon.minOrderAmount ? formatNPR(coupon.minOrderAmount) : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {formatDate(coupon.startsAt)} → {formatDate(coupon.expiresAt)}
                        {expired && (
                          <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">EXPIRED</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {coupon.usedCount}
                        <span className="text-slate-400"> / {coupon.usageLimit ?? '∞'}</span>
                        <span className="block text-xs text-slate-400">per customer ×{coupon.perUserLimit}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold', coupon.isActive && !expired ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-500')}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                          {coupon.isActive ? (expired ? 'Expired' : 'Active') : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => openEdit(coupon)} aria-label={`Edit ${coupon.code}`} className="rounded-full p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-admin-indigo">
                            <Pencil className="h-[18px] w-[18px]" aria-hidden />
                          </button>
                          <button
                            type="button"
                            disabled={toggleActiveMutation.isPending}
                            onClick={() => toggleActiveMutation.mutate(coupon)}
                            className={cn(
                              'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition disabled:opacity-40',
                              coupon.isActive
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50',
                            )}
                          >
                            <Power className="h-3.5 w-3.5" aria-hidden />
                            {coupon.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminCouponsPage;
