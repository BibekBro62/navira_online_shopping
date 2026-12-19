import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, Loader2, ShoppingBag, XCircle } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, useGSAP } from '@/lib/gsap';
import { getOrder, getPaymentStatus } from '@/services/order.service';
import { useCartStore } from '@/stores/cart.store';
import { useAuthStore } from '@/stores/auth.store';

type ReturnState = 'confirming' | 'success' | 'failed' | 'unknown';

/**
 * Landing page after the eSewa browser redirect. The redirect parameters are
 * never trusted — we reconcile with the server (which itself re-verifies the
 * eSewa signature + Transaction Status API). The cart is cleared only once
 * payment is confirmed PAID; on failure it stays intact for a retry.
 */
export function CheckoutReturnPage() {
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const clearCart = useCartStore((state) => state.clearCart);
  const reducedMotion = useReducedMotion();
  const iconRef = useRef<HTMLDivElement>(null);
  const clearedRef = useRef(false);

  const orderNumber = searchParams.get('orderNumber');
  const paymentParam = searchParams.get('payment');

  const statusQuery = useQuery({
    queryKey: ['payment-status', orderNumber],
    queryFn: () => getPaymentStatus(orderNumber!),
    enabled: Boolean(orderNumber && user),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.paymentComplete) return false;
      // Poll while eSewa settles; stops as soon as payment is confirmed.
      return 3000;
    },
    retry: 3,
  });

  const orderQuery = useQuery({
    queryKey: ['order', orderNumber],
    queryFn: () => getOrder(orderNumber!),
    enabled: Boolean(orderNumber && user && statusQuery.data?.paymentComplete),
  });

  const paymentComplete = statusQuery.data?.paymentComplete ?? false;
  const pending =
    Boolean(orderNumber) &&
    !paymentComplete &&
    (paymentParam === 'success' || statusQuery.data?.pendingVerification === true);

  let state: ReturnState = 'unknown';
  if (paymentComplete) state = 'success';
  else if (statusQuery.isLoading || pending) state = 'confirming';
  else if (paymentParam === 'failed' || statusQuery.isError) state = 'failed';

  // Clear the bag exactly once, only after server-confirmed payment.
  useEffect(() => {
    if (paymentComplete && !clearedRef.current) {
      clearedRef.current = true;
      clearCart();
    }
  }, [paymentComplete, clearCart]);

  useGSAP(
    () => {
      if (reducedMotion || !iconRef.current || state === 'confirming') return;
      gsap.fromTo(
        iconRef.current,
        { scale: 0.4, autoAlpha: 0 },
        { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'back.out(1.8)' },
      );
    },
    { dependencies: [state, reducedMotion] },
  );

  const heading =
    state === 'success'
      ? 'Payment successful'
      : state === 'confirming'
        ? 'Confirming your payment…'
        : state === 'failed'
          ? 'Payment could not be completed'
          : 'Welcome back';

  const body =
    state === 'success'
      ? 'eSewa has confirmed your payment and our studio has your order. You will find live tracking on the order page.'
      : state === 'confirming'
        ? 'We are verifying with eSewa directly — never trust this page alone, always the server. This usually takes a few seconds.'
        : state === 'failed'
          ? 'No charge was confirmed. Your bag is exactly as you left it — you can try again right away, or choose Cash on Delivery.'
          : 'If you just paid with eSewa, your confirmation will appear here. You can also check from My Orders.';

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-24 text-center">
      <div ref={iconRef} aria-hidden>
        {state === 'success' && <CircleCheck className="h-24 w-24 text-emerald-500" strokeWidth={1.25} />}
        {state === 'confirming' && <Loader2 className="h-24 w-24 animate-spin text-rust" strokeWidth={1.25} />}
        {state === 'failed' && <XCircle className="h-24 w-24 text-sale" strokeWidth={1.25} />}
        {state === 'unknown' && <ShoppingBag className="h-24 w-24 text-fog" strokeWidth={1.25} />}
      </div>

      <h1 className="mt-7 font-display text-4xl font-semibold text-charcoal">{heading}</h1>
      <p className="mt-3 max-w-md leading-relaxed text-fog">{body}</p>

      {orderNumber && (
        <p className="mt-5 text-sm text-fog">
          Order{' '}
          <code className="rounded-lg bg-cream px-2.5 py-1 font-mono text-[13px] font-bold text-charcoal">
            {orderNumber}
          </code>
          {orderQuery.data && state === 'success' && (
            <> · Total {orderQuery.data.items.length} item(s)</>
          )}
        </p>
      )}

      <div className="mt-9 flex flex-wrap justify-center gap-3">
        {orderNumber && (
          <Link to={`/orders/${orderNumber}`}>
            <Button>View Order &amp; Tracking</Button>
          </Link>
        )}
        {state === 'failed' && (
          <Link to="/checkout">
            <Button variant="esewa">Retry Checkout</Button>
          </Link>
        )}
        {state === 'confirming' && (
          <Button
            variant="outline"
            onClick={() => {
              void statusQuery.refetch();
              toast.info('Re-checking with eSewa…');
            }}
          >
            Check Again
          </Button>
        )}
        <Link to="/shop">
          <Button variant="outline">Continue Shopping</Button>
        </Link>
      </div>
    </div>
  );
}

export default CheckoutReturnPage;
