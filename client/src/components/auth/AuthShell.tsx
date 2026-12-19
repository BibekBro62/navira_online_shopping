import { useRef, type ReactNode } from 'react';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, useGSAP } from '@/lib/gsap';
import { Logo } from '@/components/layout/Logo';
import { BRAND_NAME } from '@/utils/constants';

/**
 * Split-screen auth layout: an editorial image panel (desktop) beside the
 * form. Entrance choreography (image settle + staggered rise) runs through
 * useGSAP and is skipped for reduced-motion users (content simply appears).
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    (context) => {
      if (reducedMotion) return;
      const q = context.selector;
      if (!q) return;
      const image = q('.auth-img')[0];
      if (image) {
        gsap.fromTo(image, { scale: 1.12 }, { scale: 1, duration: 1.6, ease: 'power3.out' });
      }
      const items = q('.auth-in');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { y: 22, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.08, ease: 'power3.out', delay: 0.1 },
        );
      }
    },
    { scope: ref, dependencies: [reducedMotion] },
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <div
        ref={ref}
        className="grid overflow-hidden rounded-[2rem] border border-line bg-white shadow-[0_30px_80px_-20px_rgba(15,15,17,0.25)] lg:grid-cols-[1.05fr_1fr]"
      >
        {/* Editorial panel */}
        <div className="relative hidden min-h-[600px] overflow-hidden lg:block" aria-hidden>
          <img
            src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1400&auto=format&fit=crop"
            alt=""
            className="auth-img absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/20 to-obsidian/30" />
          <div className="absolute top-8 left-8">
            <Logo variant="light" className="h-11 w-auto" />
          </div>
          <div className="absolute right-8 bottom-8 left-8">
            <p className="font-display text-3xl leading-snug font-medium text-white italic">
              “Style is a way to say who you are without having to speak.”
            </p>
            <p className="mt-3 text-xs font-bold tracking-[0.22em] text-white/60 uppercase">
              — The {BRAND_NAME} Studio
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="rounded-md bg-esewa px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
                eSewa
              </span>
              <span className="rounded-md border border-white/30 bg-white/10 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur">
                Cash on Delivery
              </span>
              <span className="rounded-md border border-white/30 bg-white/10 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur">
                Free delivery over Rs. 5,000
              </span>
            </div>
          </div>
        </div>

        {/* Form panel */}
        <div className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:py-16">
          <p className="auth-in text-[11px] font-bold tracking-[0.24em] text-rust uppercase">
            {eyebrow}
          </p>
          <h1 className="auth-in mt-2 font-display text-4xl font-semibold text-charcoal">{title}</h1>
          <p className="auth-in mt-2 text-sm leading-relaxed text-fog">{subtitle}</p>
          <div className="auth-in mt-9">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default AuthShell;
