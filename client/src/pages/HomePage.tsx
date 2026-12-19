import { useRef } from 'react';
import { Link } from 'react-router';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, ChevronDown, Leaf, ShieldCheck, Sparkles, Truck } from 'lucide-react';

import { ProductCard } from '@/components/product/ProductCard';
import { Button } from '@/components/ui/Button';
import { Magnetic } from '@/components/ui/Magnetic';
import { Reveal } from '@/components/ui/Reveal';
import { ProductGridSkeleton } from '@/components/ui/Skeleton';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, useGSAP } from '@/lib/gsap';
import { getLenis } from '@/lib/lenis';
import { listProducts, type ProductListResult } from '@/services/product.service';

const u = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?q=80&w=${w}&auto=format&fit=crop`;

const HERO_IMAGE = u('photo-1490481651871-ab68de25d43d', 1600);
const EDITORIAL_IMAGE = u('photo-1445205170230-053b83016050', 1400);
const CATEGORY_CARDS = [
  { label: 'Women', to: '/shop?gender=women', image: u('photo-1483985988355-763728e1935b', 900) },
  { label: 'Men', to: '/shop?gender=men', image: u('photo-1552374196-1ab2a1c593e8', 900) },
  { label: 'Accessories', to: '/shop?category=Accessories', image: u('photo-1553062407-98eeb64c6a62', 900) },
];
const LOOKBOOK_IMAGES = [
  { image: u('photo-1529139574466-a303027c1d8b', 900), caption: 'Street tailoring', span: 'aspect-[3/4]' },
  { image: u('photo-1515886657613-9f3515b0c78f', 900), caption: 'After dark', span: 'aspect-[3/4] lg:mt-16' },
  { image: u('photo-1496747611176-843222e1e57c', 900), caption: 'Soft structure', span: 'aspect-[3/4]' },
  { image: u('photo-1492707892479-7bc8d5a4ee93', 900), caption: 'Golden hour', span: 'aspect-[3/4] lg:mt-16' },
];

function scrollToId(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(element, { offset: -80 });
  else element.scrollIntoView({ behavior: 'smooth' });
}

function ProductSection({
  id,
  eyebrow,
  title,
  query,
  viewAllTo,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  query: UseQueryResult<ProductListResult>;
  viewAllTo: string;
}) {
  return (
    <section id={id} className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">{eyebrow}</p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-charcoal sm:text-5xl">
              {title}
            </h2>
          </div>
          <Link
            to={viewAllTo}
            className="group flex items-center gap-1.5 text-sm font-bold tracking-wide text-charcoal uppercase transition hover:text-rust"
          >
            View all
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
      </Reveal>

      <div className="mt-10">
        {query.isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : query.isError ? (
          <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center">
            <p className="font-display text-xl font-semibold">We could not load these pieces</p>
            <p className="mt-1 text-sm text-fog">Please check your connection and try again.</p>
            <Button variant="outline" className="mt-5" onClick={() => void query.refetch()}>
              Retry
            </Button>
          </div>
        ) : query.data && query.data.products.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {query.data.products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-fog">
            New pieces are being prepared by the studio. Please revisit soon.
          </p>
        )}
      </div>
    </section>
  );
}

export function HomePage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  const featuredQuery = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => listProducts({ featured: true, limit: 8, sort: 'newest' }),
  });
  const bestSellingQuery = useQuery({
    queryKey: ['products', 'best-selling'],
    queryFn: () => listProducts({ sort: 'best-selling', limit: 8 }),
  });

  useGSAP(
    (context) => {
      if (reducedMotion) return;
      const q = context.selector;
      if (!q) return;

      const timeline = gsap.timeline({ defaults: { ease: 'power4.out' } });
      const animateIn = (
        targets: HTMLElement[],
        from: gsap.TweenVars,
        to: gsap.TweenVars,
        position?: number,
      ) => {
        if (targets.length > 0) timeline.fromTo(targets, from, to, position);
      };
      animateIn(q('.hero-eyebrow') as HTMLElement[], { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7 }, 0.1);
      animateIn(
        q('.hero-line-inner') as HTMLElement[],
        { yPercent: 115 },
        { yPercent: 0, duration: 1.1, stagger: 0.13 },
        0.25,
      );
      animateIn(q('.hero-sub') as HTMLElement[], { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8 }, 0.75);
      animateIn(q('.hero-ctas') as HTMLElement[], { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8 }, 0.9);
      animateIn(q('.hero-img') as HTMLElement[], { scale: 1.18 }, { scale: 1.04, duration: 1.8, ease: 'power3.out' }, 0);

      const heroImg = q('.hero-img')[0];
      const heroSection = q('.hero-section')[0];
      if (heroImg && heroSection) {
        gsap.to(heroImg, {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: { trigger: heroSection, start: 'top top', end: 'bottom top', scrub: true },
        });
      }
      const watermark = q('.hero-watermark')[0];
      if (watermark && heroSection) {
        gsap.to(watermark, {
          xPercent: -16,
          ease: 'none',
          scrollTrigger: { trigger: heroSection, start: 'top top', end: 'bottom top', scrub: true },
        });
      }
      (q('.parallax-img') as HTMLElement[]).forEach((image) => {
        const trigger = image.parentElement;
        if (!trigger) return;
        gsap.fromTo(
          image,
          { yPercent: -8 },
          {
            yPercent: 8,
            ease: 'none',
            scrollTrigger: {
              trigger,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        );
      });
    },
    { scope: rootRef, dependencies: [reducedMotion] },
  );

  return (
    <div ref={rootRef}>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="hero-section relative overflow-hidden bg-gradient-to-br from-[#2c3a29] via-obsidian to-[#41543a] text-alabaster">
        <span
          aria-hidden
          className="hero-watermark pointer-events-none absolute -bottom-8 left-0 z-0 font-display text-[19vw] leading-none font-bold whitespace-nowrap text-outline select-none"
        >
          NAVIRA
        </span>
        {/* Ambient brass glows + film grain for photographic depth */}
        <div aria-hidden className="pointer-events-none absolute top-1/4 -left-32 z-0 h-96 w-96 rounded-full bg-brass/25 blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute right-[8%] bottom-0 z-0 h-80 w-80 rounded-full bg-brass/15 blur-[100px]" />
        <div aria-hidden className="grain-overlay pointer-events-none absolute inset-0 z-[1] opacity-[0.06] mix-blend-overlay" />
        <div className="relative z-10 mx-auto grid max-w-7xl lg:min-h-[88vh] lg:grid-cols-2">
          <div className="relative z-10 flex flex-col justify-center px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <p className="hero-eyebrow flex items-center gap-3 text-[11px] font-bold tracking-[0.28em] text-brass uppercase">
              <span className="h-px w-10 bg-brass" aria-hidden /> SS26 Editorial Drop
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[1.04] font-semibold sm:text-6xl xl:text-7xl">
              <span className="block overflow-hidden pb-1">
                <span className="hero-line-inner block">Wear the</span>
              </span>
              <span className="block overflow-hidden pb-1">
                <span className="hero-line-inner block text-brass italic">Extraordinary</span>
              </span>
              <span className="block overflow-hidden pb-2">
                <span className="hero-line-inner block">Every Day.</span>
              </span>
            </h1>
            <p className="hero-sub mt-6 max-w-md text-base leading-relaxed text-alabaster/70">
              Precision-cut essentials and statement pieces — designed in Kathmandu,
              delivered nationwide with eSewa or Cash on Delivery.
            </p>
            <div className="hero-ctas mt-9 flex flex-wrap items-center gap-4">
              <Magnetic>
                <Link to="/shop?sort=newest">
                  <Button size="lg">Shop New In</Button>
                </Link>
              </Magnetic>
              <Magnetic strength={0.22}>
                <Button variant="outline" size="lg" className="border-alabaster/40 text-alabaster hover:border-alabaster hover:bg-alabaster hover:text-obsidian" onClick={() => scrollToId('lookbook')}>
                  The Lookbook
                </Button>
              </Magnetic>
            </div>
            <dl className="hero-ctas mt-14 flex gap-10 border-t border-white/10 pt-7">
              {[
                { value: '50k+', label: 'Happy customers' },
                { value: '77', label: 'Districts served' },
                { value: '4.9', label: 'Average rating' },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className="font-display text-2xl font-semibold">{stat.value}</dd>
                  <dd className="mt-0.5 text-xs tracking-wide text-alabaster/50">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative min-h-[420px] overflow-hidden lg:min-h-full">
            <img
              src={HERO_IMAGE}
              alt="Editorial fashion look from the SS26 collection"
              className="hero-img absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-obsidian/40 via-transparent to-transparent lg:bg-gradient-to-r" aria-hidden />
            <p className="absolute right-5 bottom-24 hidden text-[11px] font-bold tracking-[0.3em] text-alabaster/80 uppercase lg:block" style={{ writingMode: 'vertical-rl' }}>
              SS26 — The Editorial
            </p>
            
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollToId('collections')}
          aria-label="Scroll to collections"
          className="absolute bottom-6 left-[25%] z-20 hidden -translate-x-1/2 flex-col items-center gap-1.5 text-alabaster/60 transition-colors hover:text-alabaster lg:flex"
        >
          <span className="text-[10px] font-bold tracking-[0.35em] uppercase">Scroll</span>
          <ChevronDown className="h-4 w-4 animate-bounce" aria-hidden />
        </button>
      </section>

      {/* ── Marquee ──────────────────────────────────────────────────────── */}
      <div className="overflow-hidden border-b border-line bg-alabaster py-5" aria-hidden>
        <div className="flex w-max animate-marquee items-center gap-8 pr-8">
          {Array.from({ length: 12 }, (_, index) => (
            <span key={index} className="flex items-center gap-8 font-display text-xl whitespace-nowrap text-charcoal/70 italic">
              New Season
              <span className="text-sm text-rust not-italic">◆</span>
              Crafted in Kathmandu
              <span className="text-sm text-rust not-italic">◆</span>
              eSewa Accepted
              <span className="text-sm text-rust not-italic">◆</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Categories ───────────────────────────────────────────────────── */}
      <section id="collections" className="mx-auto max-w-7xl scroll-mt-32 px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <Reveal>
          <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">Collections</p>
          <h2 className="mt-2 font-display text-4xl font-semibold text-charcoal sm:text-5xl">
            Shop by mood
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {CATEGORY_CARDS.map((card, index) => (
            <Reveal key={card.label} delay={index * 0.12}>
              <Link to={card.to} className="group relative block overflow-hidden rounded-3xl">
                <img
                  src={card.image}
                  alt={`${card.label} collection`}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-obsidian/65 via-transparent to-transparent" aria-hidden />
                <span className="absolute right-5 bottom-5 left-5 flex items-end justify-between text-alabaster">
                  <span className="font-display text-3xl font-semibold">{card.label}</span>
                  <span className="rounded-full bg-alabaster p-2 text-obsidian transition-transform duration-300 group-hover:rotate-45">
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Featured ─────────────────────────────────────────────────────── */}
      <ProductSection
        eyebrow="Curated for you"
        title="Featured Pieces"
        query={featuredQuery}
        viewAllTo="/shop?featured=true"
      />

      {/* ── Editorial story ──────────────────────────────────────────────── */}
      <section id="story" className="mx-auto max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="grid overflow-hidden rounded-[2.5rem] bg-obsidian text-alabaster lg:grid-cols-2">
            <div className="relative min-h-[340px] overflow-hidden lg:min-h-[520px]">
              <img
                src={EDITORIAL_IMAGE}
                alt="Inside the Navira studio rail"
                loading="lazy"
                className="parallax-img absolute inset-0 h-[116%] w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-center px-6 py-12 lg:px-14 lg:py-20">
              <p className="text-[11px] font-bold tracking-[0.24em] text-rust uppercase">Our Story</p>
              <h2 className="mt-4 font-display text-4xl leading-tight font-semibold sm:text-5xl">
                Designed slowly.
                <br />
                <span className="text-rust italic">Worn everywhere.</span>
              </h2>
              <p className="mt-5 max-w-md leading-relaxed text-alabaster/70">
                Every Navira piece begins as a sketch in our Kathmandu studio. We cut in
                small, considered runs, choosing fabrics that move with you — then check
                each garment by hand before it leaves for your doorstep.
              </p>
              <ul className="mt-7 space-y-3 text-sm text-alabaster/80">
                {[
                  'Hand-checked quality before dispatch',
                  'Small-batch drops, never mass waste',
                  'Nationwide delivery in 2–5 days',
                ].map((point) => (
                  <li key={point} className="flex items-center gap-3">
                    <Leaf className="h-4 w-4 shrink-0 text-rust" aria-hidden /> {point}
                  </li>
                ))}
              </ul>
              <div className="mt-9">
                <Link to="/shop">
                  <Button variant="white" size="lg">Shop the Collection</Button>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── Best sellers ─────────────────────────────────────────────────── */}
      <ProductSection
        eyebrow="Loved most"
        title="Most Wanted"
        query={bestSellingQuery}
        viewAllTo="/shop?sort=best-selling"
      />

      {/* ── Lookbook ─────────────────────────────────────────────────────── */}
      <section id="lookbook" className="bg-cream/60 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">SS26 Lookbook</p>
                <h2 className="mt-2 font-display text-4xl font-semibold text-charcoal italic sm:text-5xl">
                  Moments in cloth
                </h2>
              </div>
              <Link to="/shop?sort=newest" className="group flex items-center gap-1.5 text-sm font-bold tracking-wide uppercase transition hover:text-rust">
                Shop the looks
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
          </Reveal>
          <div className="mt-10 grid grid-cols-2 gap-5 lg:grid-cols-4">
            {LOOKBOOK_IMAGES.map((look, index) => (
              <Reveal key={look.caption} delay={index * 0.1} className={look.span.includes('mt-16') ? 'lg:mt-16' : ''}>
                <figure className="group relative overflow-hidden rounded-3xl">
                  <img
                    src={look.image}
                    alt={`Lookbook — ${look.caption}`}
                    loading="lazy"
                    className="aspect-[3/4] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian/70 to-transparent px-5 pt-10 pb-4 font-display text-lg text-alabaster italic opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    {look.caption}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Promises ─────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 text-center sm:grid-cols-3">
          {[
            {
              Icon: Truck,
              title: 'Nationwide Delivery',
              text: 'Kathmandu Valley Rs. 100 · Outside Rs. 200 · Free over Rs. 5,000, in 2–5 days.',
            },
            {
              Icon: ShieldCheck,
              title: 'Secure Payments',
              text: 'Verify once with eSewa HMAC signing, or simply pay cash when your parcel arrives.',
            },
            {
              Icon: Leaf,
              title: 'Considered Craft',
              text: 'Small-batch production with fabric compositions and care notes on every product.',
            },
          ].map(({ Icon, title, text }, index) => (
            <Reveal key={title} delay={index * 0.1}>
              <div className="flex flex-col items-center px-4">
                <span className="rounded-full bg-cream p-4 text-rust">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold text-charcoal">{title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-relaxed text-fog">{text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}

export default HomePage;
