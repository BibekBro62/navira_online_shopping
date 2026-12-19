import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Lock,
  MapPin,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { AddressForm } from '@/components/forms/AddressForm';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { addAddress, getAddresses } from '@/services/auth.service';
import { previewCart, validateCoupon } from '@/services/cart.service';
import { createOrder } from '@/services/order.service';
import { useCartStore, selectCartSubtotal } from '@/stores/cart.store';
import { useAuthStore } from '@/stores/auth.store';
import type { Address, CartItemInput, PaymentMethod, PaymentPayload } from '@/types/api';
import { FREE_SHIPPING_THRESHOLD_PAISE } from '@/utils/constants';
import { formatNPR } from '@/utils/format';

const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1').replace(/\/$/, '');

/** Build + submit the eSewa ePay v2 form POST exactly as their docs require. */
function submitEsewaPaymentForm(payment: PaymentPayload) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = payment.gatewayUrl;
  const fields: Record<string, string> = {
    amount: payment.amount,
    tax_amount: '0',
    total_amount: payment.amount,
    transaction_uuid: payment.transaction_uuid,
    product_code: payment.product_code,
    product_service_charge: '0',
    product_delivery_charge: '0',
    success_url: `${API_BASE}/payments/esewa/callback`,
    failure_url: `${API_BASE}/payments/esewa/failure`,
    signed_field_names: payment.signed_field_names,
    signature: payment.signature,
  };
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const localSubtotal = useCartStore(selectCartSubtotal);

  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('ESEWA');
  const [customerNote, setCustomerNote] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  const cartInputs: CartItemInput[] = useMemo(
    () => items.map((item) => ({ productId: item.productId, sku: item.sku, quantity: item.quantity })),
    [items],
  );
  const cartKey = JSON.stringify(cartInputs);

  // Empty bag → back to the shop (checked after mount; orders clear+ navigate themselves)
  useEffect(() => {
    if (items.length === 0) navigate('/shop', { replace: true });
  }, [items.length, navigate]);

  const addressesQuery = useQuery({
    queryKey: ['auth', 'addresses'],
    queryFn: getAddresses,
    enabled: Boolean(user),
  });
  const addresses = addressesQuery.data ?? [];
  const selectedAddress = addresses.find((address) => address._id === selectedAddressId);

  useEffect(() => {
    if (addresses.length === 0) {
      setShowNewAddressForm(true);
      return;
    }
    if (!selectedAddressId) {
      const preferred = addresses.find((address) => address.isDefault) ?? addresses[0];
      if (preferred?._id) setSelectedAddressId(preferred._id);
    }
  }, [addresses, selectedAddressId]);

  const previewQuery = useQuery({
    queryKey: ['cart', 'preview', cartKey, appliedCouponCode, selectedAddress?.province, selectedAddress?.district],
    queryFn: () =>
      previewCart({
        items: cartInputs,
        couponCode: appliedCouponCode ?? undefined,
        deliveryZone: selectedAddress
          ? { province: selectedAddress.province, district: selectedAddress.district }
          : undefined,
      }),
    enabled: cartInputs.length > 0,
  });
  const preview = previewQuery.data;

  const addAddressMutation = useMutation({
    mutationFn: (address: Omit<Address, '_id'>) => addAddress(address),
    onSuccess: (next, submitted) => {
      queryClient.setQueryData(['auth', 'addresses'], next);
      const created = [...next]
        .reverse()
        .find(
          (address) =>
            address.addressLine === submitted.addressLine &&
            address.fullName === submitted.fullName,
        );
      if (created?._id) setSelectedAddressId(created._id);
      setShowNewAddressForm(false);
      toast.success('Address saved and selected');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    try {
      const result = await validateCoupon({ code, items: cartInputs });
      setAppliedCouponCode(result.code);
      toast.success(`Coupon applied — you save ${formatNPR(result.discountAmount)}`);
      void queryClient.invalidateQueries({ queryKey: ['cart', 'preview'] });
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'This coupon is not valid'));
    }
  };

  const placeOrder = async () => {
    if (!selectedAddressId) {
      toast.error('Please choose or add a delivery address');
      return;
    }
    if (previewQuery.isError) {
      toast.error('Your bag needs attention before checkout — please review the summary');
      return;
    }
    setIsPlacingOrder(true);
    try {
      const { order, payment } = await createOrder({
        items: cartInputs,
        paymentMethod,
        addressId: selectedAddressId,
        couponCode: appliedCouponCode ?? undefined,
        customerNote: customerNote.trim() || undefined,
      });

      if (paymentMethod === 'ESEWA' && payment) {
        // Cart intentionally NOT cleared yet — it is cleared on the return
        // page only after eSewa payment is verified server-side, so a
        // failed payment leaves the bag intact for a retry.
        submitEsewaPaymentForm(payment);
        return;
      }

      clearCart();
      toast.success('Order placed — please keep cash ready for delivery');
      navigate(`/orders/${order._id}`, { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not place your order'));
      void queryClient.invalidateQueries({ queryKey: ['cart', 'preview'] });
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const displayedSubtotal = preview?.subtotal ?? localSubtotal;
  const displayedDiscount = preview?.discountAmount ?? 0;
  const displayedFee = preview?.deliveryFee ?? null;
  const displayedTotal = preview?.totalAmount ?? localSubtotal;
  const merchandiseAfterDiscount = displayedSubtotal - displayedDiscount;
  const freeShipRemaining = FREE_SHIPPING_THRESHOLD_PAISE - merchandiseAfterDiscount;

  if (!user) return null;

  // Staff accounts run the store; they don't shop in it. Direct them to a
  // customer account instead of letting them hit a dead-end checkout error.
  if (user.role !== 'customer') {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-cream text-rust">
          <ShieldAlert className="h-8 w-8" aria-hidden />
        </span>
        <h1 className="mt-6 font-display text-3xl font-semibold text-charcoal">
          Admin accounts can&apos;t place orders
        </h1>
        <p className="mt-3 leading-relaxed text-fog">
          You&apos;re signed in with a staff account ({user.email}). Staff accounts manage
          products, orders and customers — checkout is reserved for customer accounts so
          test purchases never pollute revenue analytics.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/login">
            <Button>Sign In as Customer</Button>
          </Link>
          <Link to="/admin">
            <Button variant="outline">Go to Dashboard</Button>
          </Link>
        </div>
        <p className="mt-5 text-xs text-fog">
          Demo customer: customer@aurelle.com / Customer@123
        </p>
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">Secure Checkout</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-charcoal sm:text-5xl">Checkout</h1>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_420px]">
        <div className="space-y-8">
          {/* ── 1 · Delivery address ─────────────────────────────────────── */}
          <section aria-labelledby="checkout-address-heading">
            <h2 id="checkout-address-heading" className="flex items-center gap-2.5 font-display text-2xl font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-obsidian text-sm font-bold text-alabaster">1</span>
              Delivery Address
            </h2>

            {addressesQuery.isLoading ? (
              <Skeleton className="mt-5 h-32 w-full rounded-2xl" />
            ) : (
              <div className="mt-5 space-y-3">
                {addresses.map((address) => {
                  const selected = selectedAddressId === address._id;
                  return (
                    <label
                      key={address._id}
                      className={cn(
                        'flex cursor-pointer gap-3.5 rounded-2xl border bg-white p-4.5 transition',
                        selected ? 'border-rust shadow-sm' : 'border-line hover:border-charcoal/40',
                      )}
                    >
                      <input
                        type="radio"
                        name="delivery-address"
                        className="mt-1 h-4 w-4 shrink-0 accent-rust"
                        checked={selected}
                        onChange={() => {
                          setSelectedAddressId(address._id!);
                          setShowNewAddressForm(false);
                        }}
                      />
                      <span className="text-sm leading-relaxed">
                        <span className="flex flex-wrap items-center gap-2 font-bold text-charcoal">
                          {address.label || 'Address'} — {address.fullName}
                          {address.isDefault && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              DEFAULT
                            </span>
                          )}
                        </span>
                        <span className="block text-charcoal/80">
                          {address.addressLine}
                          {address.landmark ? ` (near ${address.landmark})` : ''}, {address.municipality}
                          , {address.district}, {address.province} · {address.phone}
                        </span>
                      </span>
                    </label>
                  );
                })}

                {showNewAddressForm ? (
                  <div className="rounded-2xl border border-line bg-white p-5">
                    <AddressForm
                      submitLabel="Save &amp; Deliver Here"
                      isSubmitting={addAddressMutation.isPending}
                      onCancel={addresses.length > 0 ? () => setShowNewAddressForm(false) : undefined}
                      onSubmit={(values) => addAddressMutation.mutate(values)}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowNewAddressForm(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-white/60 px-5 py-4 text-sm font-bold text-charcoal transition hover:border-rust hover:text-rust"
                  >
                    <Plus className="h-4 w-4" aria-hidden /> Add a new address
                  </button>
                )}
              </div>
            )}

            <label className="mt-6 block">
              <span className="text-xs font-semibold tracking-wide text-fog uppercase">
                Delivery note (optional)
              </span>
              <textarea
                value={customerNote}
                onChange={(event) => setCustomerNote(event.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Call on arrival, leave at gate, …"
                className="mt-1.5 w-full resize-none rounded-xl border border-line bg-white px-4 py-3 text-sm outline-none placeholder:text-fog/50 focus:border-rust"
              />
            </label>
          </section>

          {/* ── 2 · Payment ──────────────────────────────────────────────── */}
          <section aria-labelledby="checkout-payment-heading">
            <h2 id="checkout-payment-heading" className="flex items-center gap-2.5 font-display text-2xl font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-obsidian text-sm font-bold text-alabaster">2</span>
              Payment Method
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('ESEWA')}
                aria-pressed={paymentMethod === 'ESEWA'}
                className={cn(
                  'rounded-2xl border bg-white p-5 text-left transition',
                  paymentMethod === 'ESEWA'
                    ? 'border-esewa shadow-md ring-1 ring-esewa'
                    : 'border-line hover:border-esewa/60',
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="rounded-lg bg-esewa px-3 py-1.5 text-sm font-extrabold tracking-wide text-white">
                    eSewa
                  </span>
                  {paymentMethod === 'ESEWA' && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-esewa text-white">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  )}
                </span>
                <span className="mt-3 block text-sm leading-relaxed text-fog">
                  Pay instantly and securely. Your payment is verified by our server
                  (signature + transaction status) before confirmation.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                aria-pressed={paymentMethod === 'COD'}
                className={cn(
                  'rounded-2xl border bg-white p-5 text-left transition',
                  paymentMethod === 'COD'
                    ? 'border-rust shadow-md ring-1 ring-rust'
                    : 'border-line hover:border-rust/60',
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-bold text-charcoal">
                    <Banknote className="h-5 w-5 text-rust" aria-hidden /> Cash on Delivery
                  </span>
                  {paymentMethod === 'COD' && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rust text-white">
                      <Banknote className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  )}
                </span>
                <span className="mt-3 block text-sm leading-relaxed text-fog">
                  Pay in cash when your parcel arrives. Please keep{' '}
                  <strong className="text-charcoal">{formatNPR(displayedTotal)}</strong> ready.
                </span>
              </button>
            </div>
          </section>

          <p className="flex items-center gap-2 text-xs text-fog">
            <MapPin className="h-3.5 w-3.5" aria-hidden />
            Delivering to {selectedAddress ? `${selectedAddress.district}, ${selectedAddress.province}` : '— select an address to lock in your exact delivery fee'}
          </p>
        </div>

        {/* ── Summary ────────────────────────────────────────────────────── */}
        <aside className="rounded-3xl border border-line bg-white p-6 shadow-xl shadow-charcoal/5 lg:sticky lg:top-32" aria-label="Order summary">
          <h2 className="font-display text-2xl font-semibold">Your Order</h2>

          <ul className="mt-5 max-h-72 space-y-4 overflow-y-auto pr-1">
            {items.map((item) => {
              const serverItem = preview?.items.find(
                (line) => line.variantSku === item.sku,
              );
              return (
                <li key={`${item.productId}:${item.sku}`} className="flex items-center gap-3">
                  <span className="relative shrink-0">
                    <img src={item.imageUrl} alt="" className="h-14 w-11 rounded-lg object-cover" loading="lazy" />
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-obsidian px-1 text-[10px] font-bold text-white">
                      {item.quantity}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-semibold text-charcoal">{item.productName}</span>
                    <span className="text-fog">
                      {item.colorName} · {item.size}
                    </span>
                  </span>
                  <span className="text-sm font-bold">
                    {formatNPR(serverItem ? serverItem.lineTotal : item.unitPrice * item.quantity)}
                  </span>
                </li>
              );
            })}
          </ul>

          {/* Coupon */}
          {appliedCouponCode ? (
            <div className="mt-5 flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-sm">
              <span className="flex items-center gap-2 font-bold text-emerald-800">
                <Tag className="h-4 w-4" aria-hidden /> {appliedCouponCode} applied
              </span>
              <button
                type="button"
                onClick={() => {
                  setAppliedCouponCode(null);
                  setCouponInput('');
                }}
                aria-label="Remove coupon"
                className="rounded-full p-1 text-emerald-700 transition hover:bg-emerald-100"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : (
            <div className="mt-5 flex gap-2">
              <input
                value={couponInput}
                onChange={(event) => setCouponInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void applyCoupon();
                  }
                }}
                placeholder="Coupon code"
                aria-label="Coupon code"
                className="w-full rounded-xl border border-line px-4 py-2.5 text-sm uppercase outline-none placeholder:normal-case placeholder:text-fog/50 focus:border-rust"
              />
              <Button variant="outline" size="md" type="button" onClick={() => void applyCoupon()}>
                Apply
              </Button>
            </div>
          )}

          {previewQuery.isError && (
            <p role="alert" className="mt-4 rounded-xl border border-sale/30 bg-sale/5 px-4 py-3 text-sm font-medium text-sale">
              {getApiErrorMessage(
                previewQuery.error,
                'Your bag could not be priced — an item may be sold out.',
              )}
            </p>
          )}

          <dl className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-fog">Subtotal</dt>
              <dd className="font-semibold">{formatNPR(displayedSubtotal)}</dd>
            </div>
            {displayedDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Coupon discount</dt>
                <dd className="font-semibold">−{formatNPR(displayedDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-fog">Delivery</dt>
              <dd className="font-semibold">
                {displayedFee === null ? (
                  <span className="text-fog">After address</span>
                ) : displayedFee === 0 ? (
                  <span className="text-emerald-700">FREE</span>
                ) : (
                  formatNPR(displayedFee)
                )}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base">
              <dt className="font-bold">Total</dt>
              <dd className="font-display text-2xl font-bold text-charcoal">
                {formatNPR(displayedTotal)}
              </dd>
            </div>
          </dl>

          {freeShipRemaining > 0 && displayedFee !== 0 && (
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-fog">
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rust" aria-hidden />
              Add {formatNPR(freeShipRemaining)} more merchandise for free delivery.
            </p>
          )}

          <Button
            variant={paymentMethod === 'ESEWA' ? 'esewa' : 'primary'}
            size="lg"
            className="mt-6 w-full"
            loading={isPlacingOrder}
            disabled={!selectedAddressId || previewQuery.isError || previewQuery.isLoading}
            onClick={() => void placeOrder()}
          >
            {paymentMethod === 'ESEWA' ? 'Pay with eSewa' : 'Place Order · Pay on Delivery'}
          </Button>

          <p className="mt-3.5 flex items-center justify-center gap-1.5 text-center text-xs text-fog">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            {paymentMethod === 'ESEWA'
              ? 'You will be redirected to eSewa to complete payment securely.'
              : 'No prepayment needed — pay the courier when your parcel arrives.'}
          </p>

          <p className="mt-4 text-center text-xs text-fog">
            By ordering you agree to our delivery terms. Problems?{' '}
            <Link to="/orders" className="font-bold text-charcoal underline-offset-2 hover:text-rust hover:underline">
              Track orders here
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
}

export default CheckoutPage;
