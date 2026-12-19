import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getLenis } from '@/lib/lenis';
import { gsap } from '@/lib/gsap';
import { cn } from '@/lib/cn';
import {
  selectCartSubtotal,
  useCartStore,
  type CartLine,
} from '@/stores/cart.store';
import { useUiStore } from '@/stores/ui.store';
import { FREE_SHIPPING_THRESHOLD_PAISE } from '@/utils/constants';
import { formatNPR } from '@/utils/format';

function CartLineRow({ line }: { line: CartLine }) {
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const closeCart = useUiStore((state) => state.closeCart);

  return (
    <li className="flex gap-4 border-b border-line py-4">
      <Link
        to={`/product/${line.productId}`}
        className="block h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-cream"
        aria-label={line.productName}
      >
        {line.imageUrl ? (
          <img src={line.imageUrl} alt={line.productName} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-fog">
            <ShoppingBag className="h-6 w-6" aria-hidden />
          </div>
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/product/${line.productId}`}
            onClick={closeCart}
            className="block truncate text-sm font-semibold text-charcoal transition-colors hover:text-rust"
          >
            {line.productName}
          </Link>
          <button
            type="button"
            onClick={() => removeItem(line.productId, line.sku)}
            aria-label={`Remove ${line.productName}`}
            className="rounded-full p-1 text-fog transition hover:bg-charcoal/5 hover:text-sale"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-fog">
          <span
            className="inline-block h-3 w-3 rounded-full border border-line"
            style={{ backgroundColor: line.colorHex }}
            aria-hidden
          />
          {line.colorName} · Size {line.size}
        </p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="flex items-center rounded-full border border-line">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={line.quantity <= 1}
              onClick={() =>
                updateQuantity(line.productId, line.sku, line.quantity - 1)
              }
              className="p-1.5 px-2 transition hover:text-rust disabled:opacity-30"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-6 text-center text-sm font-semibold">{line.quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={line.quantity >= line.maxStock}
              onClick={() =>
                updateQuantity(line.productId, line.sku, line.quantity + 1)
              }
              className="p-1.5 px-2 transition hover:text-rust disabled:opacity-30"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-sm font-bold text-charcoal">
            {formatNPR(line.unitPrice * line.quantity)}
          </p>
        </div>
      </div>
    </li>
  );
}

/**
 * Slide-over cart with a GSAP timeline (backdrop fade + panel travel).
 * Closing animates out before unmounting; body scroll locks via Lenis stop.
 */
export function CartDrawer() {
  const navigate = useNavigate();
  const open = useUiStore((state) => state.cartOpen);
  const closeCart = useUiStore((state) => state.closeCart);
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore(selectCartSubtotal);
  const reducedMotion = useReducedMotion();

  const [rendered, setRendered] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Mount first, animate in a later effect — refs only exist after commit.
  useEffect(() => {
    if (open) setRendered(true);
  }, [open]);

  useEffect(() => {
    if (!rendered) return;

    if (open) {
      getLenis()?.stop();
      document.body.style.overflow = 'hidden';
      if (!reducedMotion && backdropRef.current && panelRef.current) {
        gsap.fromTo(
          backdropRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.3, ease: 'power2.out' },
        );
        gsap.fromTo(
          panelRef.current,
          { x: '100%' },
          { x: '0%', duration: 0.55, ease: 'power4.out' },
        );
      }
      return;
    }

    const finish = () => {
      setRendered(false);
      getLenis()?.start();
      document.body.style.overflow = '';
    };
    if (reducedMotion || !panelRef.current) {
      finish();
    } else {
      if (backdropRef.current) {
        gsap.to(backdropRef.current, { opacity: 0, duration: 0.3, ease: 'power2.in' });
      }
      gsap.to(panelRef.current, {
        x: '100%',
        duration: 0.42,
        ease: 'power3.in',
        onComplete: finish,
      });
    }
  }, [open, rendered, reducedMotion]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeCart();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, closeCart]);

  if (!rendered) return null;

  const remaining = FREE_SHIPPING_THRESHOLD_PAISE - subtotal;
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD_PAISE) * 100);

  const goCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div
        ref={backdropRef}
        className="absolute inset-0 bg-obsidian/55 backdrop-blur-[2px]"
        onClick={closeCart}
      />
      <aside
        ref={panelRef}
        className="absolute top-0 right-0 flex h-full w-full max-w-md flex-col bg-alabaster shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 className="font-display text-2xl font-semibold text-charcoal">
            Your Bag{' '}
            <span className="text-base font-normal text-fog">
              ({items.reduce((sum, item) => sum + item.quantity, 0)})
            </span>
          </h2>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close bag"
            className="rounded-full p-2 transition hover:bg-charcoal/5 hover:text-rust"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <span className="rounded-full bg-cream p-5 text-fog">
              <ShoppingBag className="h-8 w-8" aria-hidden />
            </span>
            <p className="font-display text-xl font-semibold">Your bag is empty</p>
            <p className="max-w-xs text-sm text-fog">
              Beautiful things are waiting. Start with this season&apos;s new arrivals.
            </p>
            <Button
              onClick={() => {
                closeCart();
                navigate('/shop?sort=newest');
              }}
            >
              Start Shopping <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        ) : (
          <>
            <div className="border-b border-line px-6 py-4">
              <p className="flex items-center gap-2 text-sm text-charcoal">
                <Truck className="h-4 w-4 text-rust" aria-hidden />
                {remaining > 0 ? (
                  <>
                    Add <strong>{formatNPR(remaining)}</strong> more for free delivery
                  </>
                ) : (
                  <span className="font-semibold text-emerald-700">
                    You have unlocked free delivery
                  </span>
                )}
              </p>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-charcoal/10">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    remaining > 0 ? 'bg-rust' : 'bg-emerald-500',
                  )}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <ul className="flex-1 overflow-y-auto px-6">
              {items.map((line) => (
                <CartLineRow key={`${line.productId}:${line.sku}`} line={line} />
              ))}
            </ul>

            <div className="border-t border-line px-6 py-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-fog">Subtotal</span>
                <span className="font-display text-xl font-bold text-charcoal">
                  {formatNPR(subtotal)}
                </span>
              </div>
              <p className="mt-1 text-xs text-fog">
                Delivery and any discounts are calculated at checkout.
              </p>
              <Button className="mt-4 w-full" size="lg" onClick={goCheckout}>
                Proceed to Checkout <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className="rounded-md bg-esewa px-2 py-0.5 text-[10px] font-extrabold text-white">
                  eSewa
                </span>
                <span className="rounded-md border border-line px-2 py-0.5 text-[10px] font-bold text-charcoal">
                  Cash on Delivery
                </span>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export default CartDrawer;
