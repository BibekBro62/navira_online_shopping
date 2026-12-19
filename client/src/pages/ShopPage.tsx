import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, SearchX, SlidersHorizontal, X } from 'lucide-react';

import { ProductCard } from '@/components/product/ProductCard';
import { Button } from '@/components/ui/Button';
import { ProductGridSkeleton } from '@/components/ui/Skeleton';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, useGSAP } from '@/lib/gsap';
import { scrollToTop } from '@/lib/lenis';
import { cn } from '@/lib/cn';
import { listProducts, type ProductListParams } from '@/services/product.service';
import { GENDERS, PRODUCT_CATEGORIES, PRODUCT_SORTS, SIZES } from '@/utils/constants';

const PAGE_LIMIT = 12;
const PRICE_PRESETS = [
  { label: 'Under Rs. 1,000', min: undefined, max: 100_000 },
  { label: 'Rs. 1,000 – 2,500', min: 100_000, max: 250_000 },
  { label: 'Rs. 2,500 – 5,000', min: 250_000, max: 500_000 },
  { label: 'Above Rs. 5,000', min: 500_000, max: undefined },
] as const;

function parseBoolean(value: string | null): boolean | undefined {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

function parsePaisaParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const reducedMotion = useReducedMotion();
  const gridRef = useRef<HTMLDivElement>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const [minPriceInput, setMinPriceInput] = useState(() => {
    const value = parsePaisaParam(searchParams.get('minPrice'));
    return value === undefined ? '' : String(value / 100);
  });
  const [maxPriceInput, setMaxPriceInput] = useState(() => {
    const value = parsePaisaParam(searchParams.get('maxPrice'));
    return value === undefined ? '' : String(value / 100);
  });

  const query = useMemo<ProductListParams>(() => {
    const sort = searchParams.get('sort') ?? 'newest';
    return {
      category: searchParams.get('category') ?? undefined,
      gender: searchParams.get('gender') ?? undefined,
      size: searchParams.get('size') ?? undefined,
      color: searchParams.get('color') ?? undefined,
      search: searchParams.get('search') ?? undefined,
      minPrice: parsePaisaParam(searchParams.get('minPrice')),
      maxPrice: parsePaisaParam(searchParams.get('maxPrice')),
      featured: parseBoolean(searchParams.get('featured')),
      inStock: parseBoolean(searchParams.get('inStock')),
      sort,
      page: Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1),
      limit: PAGE_LIMIT,
    };
  }, [searchParams]);

  useEffect(() => {
    setSearchInput(searchParams.get('search') ?? '');
  }, [searchParams]);

  const productsQuery = useQuery({
    queryKey: ['products', 'list', query],
    queryFn: () => listProducts(query),
  });

  const products = productsQuery.data?.products ?? [];
  const pagination = productsQuery.data?.pagination;

  useGSAP(
    () => {
      if (reducedMotion || !gridRef.current || products.length === 0) return;
      gsap.fromTo(
        gridRef.current.children,
        { y: 26, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, stagger: 0.05, ease: 'power3.out', overwrite: 'auto' },
      );
    },
    { scope: gridRef, dependencies: [productsQuery.data, reducedMotion] },
  );

  const colors = useMemo(() => {
    const byName = new Map<string, string>();
    for (const product of products) {
      for (const variant of product.variants) {
        if (!byName.has(variant.colorName)) byName.set(variant.colorName, variant.colorHex);
      }
    }
    return [...byName.entries()].map(([name, hex]) => ({ name, hex }));
  }, [products]);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    if (!('page' in patch)) next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const applyPrice = () => {
    const min = Number.parseFloat(minPriceInput);
    const max = Number.parseFloat(maxPriceInput);
    updateParams({
      minPrice: Number.isFinite(min) && min >= 0 ? String(Math.round(min * 100)) : null,
      maxPrice: Number.isFinite(max) && max >= 0 ? String(Math.round(max * 100)) : null,
    });
  };

  const clearAll = () => {
    setSearchParams({}, { replace: true });
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchInput('');
  };

  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (query.category) activeChips.push({ key: 'category', label: query.category, clear: () => updateParams({ category: null }) });
  if (query.gender) activeChips.push({ key: 'gender', label: query.gender, clear: () => updateParams({ gender: null }) });
  if (query.size) activeChips.push({ key: 'size', label: `Size ${query.size === 'FREE' ? 'One Size' : query.size}`, clear: () => updateParams({ size: null }) });
  if (query.color) activeChips.push({ key: 'color', label: query.color, clear: () => updateParams({ color: null }) });
  if (query.search) activeChips.push({ key: 'search', label: `"${query.search}"`, clear: () => updateParams({ search: null }) });
  if (query.featured) activeChips.push({ key: 'featured', label: 'Featured', clear: () => updateParams({ featured: null }) });
  if (query.inStock) activeChips.push({ key: 'inStock', label: 'In stock', clear: () => updateParams({ inStock: null }) });
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    activeChips.push({
      key: 'price',
      label: `Rs. ${(query.minPrice ?? 0) / 100} – ${query.maxPrice === undefined ? '∞' : query.maxPrice / 100}`,
      clear: () => { updateParams({ minPrice: null, maxPrice: null }); setMinPriceInput(''); setMaxPriceInput(''); },
    });
  }

  const title = query.search
    ? `Results for “${query.search}”`
    : query.category ?? 'Shop All';

  const filterPanel = (
    <div className="space-y-8">
      {/* Category */}
      <section>
        <h3 className="text-xs font-bold tracking-[0.18em] text-charcoal uppercase">Category</h3>
        <ul className="mt-3 space-y-1">
          <li>
            <button
              type="button"
              onClick={() => updateParams({ category: null })}
              className={cn('flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-cream', !query.category && 'font-bold text-rust')}
            >
              All Categories {!query.category && <Check className="h-4 w-4" aria-hidden />}
            </button>
          </li>
          {PRODUCT_CATEGORIES.map((category) => (
            <li key={category}>
              <button
                type="button"
                onClick={() => updateParams({ category })}
                className={cn('flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-cream', query.category === category && 'font-bold text-rust')}
              >
                {category}
                {query.category === category && <Check className="h-4 w-4" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Gender */}
      <section>
        <h3 className="text-xs font-bold tracking-[0.18em] text-charcoal uppercase">Gender</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => updateParams({ gender: null })}
            className={cn('rounded-full border px-3.5 py-1.5 text-sm transition', !query.gender ? 'border-charcoal bg-charcoal text-alabaster' : 'border-line bg-white hover:border-charcoal')}
          >
            All
          </button>
          {GENDERS.map((gender) => (
            <button
              key={gender.value}
              type="button"
              onClick={() => updateParams({ gender: gender.value })}
              className={cn('rounded-full border px-3.5 py-1.5 text-sm transition', query.gender === gender.value ? 'border-charcoal bg-charcoal text-alabaster' : 'border-line bg-white hover:border-charcoal')}
            >
              {gender.label}
            </button>
          ))}
        </div>
      </section>

      {/* Size */}
      <section>
        <h3 className="text-xs font-bold tracking-[0.18em] text-charcoal uppercase">Size</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {SIZES.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => updateParams({ size: query.size === size ? null : size })}
              aria-pressed={query.size === size}
              className={cn('min-w-11 rounded-xl border px-2 py-2 text-sm font-semibold transition', query.size === size ? 'border-rust bg-rust text-white' : 'border-line bg-white hover:border-charcoal')}
            >
              {size === 'FREE' ? 'One' : size}
            </button>
          ))}
        </div>
      </section>

      {/* Color */}
      {colors.length > 0 && (
        <section>
          <h3 className="text-xs font-bold tracking-[0.18em] text-charcoal uppercase">Color</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color.name}
                type="button"
                title={color.name}
                aria-label={`Filter by ${color.name}`}
                aria-pressed={query.color === color.name}
                onClick={() => updateParams({ color: query.color === color.name ? null : color.name })}
                className={cn('h-8 w-8 rounded-full border-2 transition', query.color === color.name ? 'scale-110 border-rust' : 'border-line hover:border-charcoal/40')}
                style={{ backgroundColor: color.hex }}
              />
            ))}
          </div>
          {query.color && <p className="mt-2 text-xs text-fog">{query.color}</p>}
        </section>
      )}

      {/* Price */}
      <section>
        <h3 className="text-xs font-bold tracking-[0.18em] text-charcoal uppercase">Price (Rs.)</h3>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={minPriceInput}
            onChange={(event) => setMinPriceInput(event.target.value)}
            inputMode="numeric"
            placeholder="Min"
            aria-label="Minimum price in Rs."
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none placeholder:text-fog/50 focus:border-rust"
          />
          <span className="text-fog" aria-hidden>–</span>
          <input
            value={maxPriceInput}
            onChange={(event) => setMaxPriceInput(event.target.value)}
            inputMode="numeric"
            placeholder="Max"
            aria-label="Maximum price in Rs."
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none placeholder:text-fog/50 focus:border-rust"
          />
          <Button type="button" size="sm" onClick={applyPrice}>Go</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRICE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                updateParams({
                  minPrice: preset.min === undefined ? null : String(preset.min),
                  maxPrice: preset.max === undefined ? null : String(preset.max),
                })
              }
              className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold transition hover:border-rust hover:text-rust"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Toggles */}
      <section className="space-y-3">
        {[
          { key: 'inStock', label: 'In stock only', value: Boolean(query.inStock) },
          { key: 'featured', label: 'Featured pieces', value: Boolean(query.featured) },
        ].map((toggle) => (
          <button
            key={toggle.key}
            type="button"
            role="switch"
            aria-checked={toggle.value}
            onClick={() => updateParams({ [toggle.key]: toggle.value ? null : 'true' })}
            className="flex w-full items-center justify-between text-sm font-medium"
          >
            {toggle.label}
            <span className={cn('relative h-6 w-11 rounded-full transition-colors', toggle.value ? 'bg-rust' : 'bg-charcoal/15')}>
              <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', toggle.value ? 'left-[22px]' : 'left-0.5')} />
            </span>
          </button>
        ))}
      </section>

      {activeChips.length > 0 && (
        <Button variant="outline" className="w-full" onClick={clearAll}>
          Clear all filters
        </Button>
      )}
    </div>
  );

  const goToPage = (page: number) => {
    updateParams({ page: String(page) });
    scrollToTop();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header>
        <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">The Collection</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-charcoal capitalize sm:text-5xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-fog">
          {productsQuery.isLoading
            ? 'Loading pieces…'
            : `${pagination?.total ?? products.length} piece${(pagination?.total ?? products.length) === 1 ? '' : 's'}`}
        </p>
      </header>

      {/* Toolbar */}
      <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-line py-4">
        <form
          className="min-w-48 flex-1 sm:max-w-xs"
          onSubmit={(event) => {
            event.preventDefault();
            updateParams({ search: searchInput.trim() || null });
          }}
        >
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search the collection…"
            aria-label="Search products"
            className="w-full rounded-full border border-line bg-white px-4 py-2.5 text-sm outline-none placeholder:text-fog/50 focus:border-rust"
          />
        </form>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-sm font-semibold transition hover:border-charcoal lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
          {activeChips.length > 0 && (
            <span className="rounded-full bg-rust px-1.5 text-[10px] font-bold text-white">
              {activeChips.length}
            </span>
          )}
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm">
          <span className="hidden text-fog sm:block">Sort by</span>
          <select
            value={query.sort}
            onChange={(event) => updateParams({ sort: event.target.value })}
            aria-label="Sort products"
            className="rounded-full border border-line bg-white px-4 py-2.5 text-sm font-semibold outline-none focus:border-rust"
          >
            {PRODUCT_SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                {sort.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              className="flex items-center gap-1.5 rounded-full bg-charcoal px-3 py-1.5 text-xs font-semibold text-alabaster transition hover:bg-rust"
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label} <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          ))}
          <button type="button" onClick={clearAll} className="text-xs font-bold text-rust uppercase tracking-wide hover:underline">
            Clear all
          </button>
        </div>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Product filters">
          <div className="sticky top-36">{filterPanel}</div>
        </aside>

        <div>
          {productsQuery.isLoading ? (
            <ProductGridSkeleton count={9} />
          ) : productsQuery.isError ? (
            <div className="rounded-2xl border border-line bg-white px-6 py-16 text-center">
              <p className="font-display text-2xl font-semibold">Something went wrong</p>
              <p className="mt-1 text-sm text-fog">We could not load the collection.</p>
              <Button variant="outline" className="mt-5" onClick={() => void productsQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
              <SearchX className="mx-auto h-10 w-10 text-fog" aria-hidden />
              <p className="mt-4 font-display text-2xl font-semibold">No pieces match those filters</p>
              <p className="mt-1 text-sm text-fog">Try widening the price range or clearing a filter.</p>
              <Button className="mt-5" onClick={clearAll}>Clear all filters</Button>
            </div>
          ) : (
            <>
              <div ref={gridRef} className="grid grid-cols-2 gap-x-5 gap-y-10 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {pagination && pagination.totalPages > 1 && (
                <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
                  <button
                    type="button"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => goToPage(pagination.page - 1)}
                    className="rounded-full border border-line bg-white p-2.5 transition hover:border-charcoal disabled:opacity-30"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  </button>
                  {Array.from({ length: pagination.totalPages }, (_, index) => index + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => goToPage(page)}
                      aria-current={page === pagination.page ? 'page' : undefined}
                      className={cn(
                        'h-10 w-10 rounded-full text-sm font-bold transition',
                        page === pagination.page
                          ? 'bg-obsidian text-alabaster'
                          : 'border border-line bg-white hover:border-charcoal',
                      )}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={!pagination.hasNextPage}
                    onClick={() => goToPage(pagination.page + 1)}
                    className="rounded-full border border-line bg-white p-2.5 transition hover:border-charcoal disabled:opacity-30"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-obsidian/55" onClick={() => setMobileFiltersOpen(false)} />
          <div className="absolute top-0 left-0 flex h-full w-[85%] max-w-sm flex-col bg-alabaster shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-xl font-semibold">Filters</h2>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters" className="rounded-full p-2 hover:bg-charcoal/5">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">{filterPanel}</div>
            <div className="border-t border-line p-4">
              <Button className="w-full" onClick={() => setMobileFiltersOpen(false)}>
                View {pagination?.total ?? products.length} pieces
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ShopPage;
