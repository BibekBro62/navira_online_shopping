import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  ChevronDown,
  Minus,
  PackageCheck,
  Pencil,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';

import { ProductCard } from '@/components/product/ProductCard';
import { SizeGuideModal } from '@/components/product/SizeGuideModal';
import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { Stars } from '@/components/ui/Stars';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getApiErrorMessage } from '@/lib/axios';
import { gsap, useGSAP } from '@/lib/gsap';
import { cn } from '@/lib/cn';
import { listMyOrders } from '@/services/order.service';
import * as productService from '@/services/product.service';
import * as reviewService from '@/services/review.service';
import { useAuthStore } from '@/stores/auth.store';
import { useCartStore } from '@/stores/cart.store';
import { useUiStore } from '@/stores/ui.store';
import type { Review } from '@/types/api';
import { SIZES } from '@/utils/constants';
import { formatDate } from '@/utils/format';

function sizeOrder(size: string): number {
  const index = SIZES.indexOf(size as (typeof SIZES)[number]);
  return index === -1 ? SIZES.length : index;
}

function StarsInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star === 1 ? '' : 's'}`}
          onMouseEnter={() => setHover(star)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(star)}
          className="text-2xl leading-none transition-transform hover:scale-110"
        >
          <span className={(hover || value) >= star ? 'text-amber-400' : 'text-charcoal/20'}>
            ★
          </span>
        </button>
      ))}
      <span className="ml-1 text-sm text-fog">{(hover || value) > 0 ? `${hover || value}/5` : ''}</span>
    </div>
  );
}

function ReviewForm({
  productId,
  editing,
  onDone,
}: {
  productId: string;
  editing: Review | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(editing?.rating ?? 0);
  const [title, setTitle] = useState(editing?.title ?? '');
  const [comment, setComment] = useState(editing?.comment ?? '');

  useEffect(() => {
    setRating(editing?.rating ?? 0);
    setTitle(editing?.title ?? '');
    setComment(editing?.comment ?? '');
  }, [editing]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (rating < 1) throw new Error('Please select a star rating');
      if (comment.trim().length < 3) throw new Error('Please write a short review (min 3 characters)');
      if (editing) {
        return reviewService.updateReview(editing._id, { rating, title: title.trim(), comment: comment.trim() });
      }
      return reviewService.createReview({ productId, rating, title: title.trim(), comment: comment.trim() });
    },
    onSuccess: () => {
      toast.success(editing ? 'Review updated' : 'Review submitted — thank you!');
      void queryClient.invalidateQueries({ queryKey: ['reviews', productId] });
      onDone();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-white p-5">
      <h3 className="font-display text-lg font-semibold">
        {editing ? 'Edit your review' : 'Write a review'}
      </h3>
      <StarsInput value={rating} onChange={setRating} />
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Headline (optional)"
        maxLength={120}
        className="w-full rounded-xl border border-line px-4 py-3 text-sm outline-none placeholder:text-fog/50 focus:border-rust"
      />
      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="How did it fit? How is the fabric?"
        rows={3}
        maxLength={2000}
        className="w-full resize-none rounded-xl border border-line px-4 py-3 text-sm outline-none placeholder:text-fog/50 focus:border-rust"
      />
      <div className="flex gap-3">
        <Button type="submit" loading={mutation.isPending}>
          {editing ? 'Save changes' : 'Submit review'}
        </Button>
        {editing && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function ProductDetailPage() {
  const { identifier = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useUiStore((state) => state.openCart);
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  const productQuery = useQuery({
    queryKey: ['product', identifier],
    queryFn: () => productService.getProduct(identifier),
    enabled: Boolean(identifier),
  });
  const product = productQuery.data?.product;
  const related = productQuery.data?.related ?? [];

  const [imageIndex, setImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [zoom, setZoom] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const activeVariants = useMemo(
    () => (product?.variants ?? []).filter((variant) => variant.isActive),
    [product],
  );
  const sizes = useMemo(
    () => [...new Set(activeVariants.map((variant) => variant.size))].sort((a, b) => sizeOrder(a) - sizeOrder(b)),
    [activeVariants],
  );
  const colorsForSize = useMemo(() => {
    const seen = new Map<string, string>();
    for (const variant of activeVariants) {
      if (variant.size === selectedSize && !seen.has(variant.colorName)) {
        seen.set(variant.colorName, variant.colorHex);
      }
    }
    return [...seen.entries()].map(([name, hex]) => ({ name, hex }));
  }, [activeVariants, selectedSize]);

  const selectedVariant = activeVariants.find(
    (variant) => variant.size === selectedSize && variant.colorName === selectedColor,
  );

  // Reset selections whenever a new product loads.
  useEffect(() => {
    setImageIndex(0);
    setQuantity(1);
    setEditingReview(null);
    if (!product) return;
    const variants = product.variants.filter((variant) => variant.isActive);
    const availableSizes = [...new Set(variants.map((variant) => variant.size))].sort(
      (a, b) => sizeOrder(a) - sizeOrder(b),
    );
    const preferredSize = availableSizes.includes('M') ? 'M' : availableSizes[0];
    setSelectedSize(preferredSize ?? '');
    const firstColor = variants.find((variant) => variant.size === preferredSize)?.colorName;
    setSelectedColor(firstColor ?? '');
  }, [product]);

  // Keep color valid for the chosen size; clamp quantity to variant stock.
  useEffect(() => {
    if (colorsForSize.length > 0 && !colorsForSize.some((color) => color.name === selectedColor)) {
      setSelectedColor(colorsForSize[0].name);
    }
  }, [colorsForSize, selectedColor]);

  useEffect(() => {
    if (selectedVariant && quantity > selectedVariant.stock) {
      setQuantity(Math.max(1, selectedVariant.stock));
    }
  }, [selectedVariant, quantity]);

  useGSAP(
    (context) => {
      if (reducedMotion || !product) return;
      const q = context.selector;
      if (!q) return;
      const targets = q('.detail-fade');
      if (targets.length === 0) return;
      gsap.fromTo(
        targets,
        { y: 26, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.09, ease: 'power3.out' },
      );
    },
    { scope: rootRef, dependencies: [product?._id, reducedMotion] },
  );

  const reviewsQuery = useInfiniteQuery({
    queryKey: ['reviews', product?._id],
    initialPageParam: 1,
    enabled: Boolean(product),
    queryFn: ({ pageParam }) => reviewService.listReviews(product!.slug, pageParam, 10),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
  });
  const reviews = reviewsQuery.data?.pages.flatMap((page) => page.reviews) ?? [];

  // Review eligibility: only buyers whose order for THIS product is
  // DELIVERED may review (mirrors the server rule). We also surface their
  // in-flight order so the locked state can point at tracking instead of
  // showing a form that would be rejected on submit.
  const myOrdersQuery = useQuery({
    queryKey: ['orders', 'mine', 'for-review', user?._id],
    queryFn: () => listMyOrders({ limit: 50, page: 1 }),
    enabled: Boolean(user && product),
  });
  const myOrders = myOrdersQuery.data?.orders ?? [];
  const hasDeliveredPurchase =
    Boolean(product) &&
    myOrders.some(
      (order) =>
        order.status === 'DELIVERED' &&
        order.items.some((item) => item.product === product?._id),
    );
  const inFlightOrder = myOrders.find(
    (order) =>
      order.status !== 'DELIVERED' &&
      order.status !== 'CANCELLED' &&
      order.items.some((item) => item.product === product?._id),
  );
  const ownReview = user ? (reviews.find((review) => review.user._id === user._id) ?? null) : null;
  const reviewFormEditing = editingReview ?? ownReview;

  const deleteReviewMutation = useMutation({
    mutationFn: (reviewId: string) => reviewService.deleteReview(reviewId),
    onSuccess: () => {
      toast.success('Review deleted');
      void queryClient.invalidateQueries({ queryKey: ['reviews', product?._id] });
      void queryClient.invalidateQueries({ queryKey: ['product', identifier] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (productQuery.isLoading) {
    return (
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8">
        <Skeleton className="aspect-[3/4] w-full rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-10 w-4/5" />
          <Skeleton className="h-6 w-2/5" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl font-semibold">Piece not found</h1>
        <p className="mt-3 text-fog">
          This product may have sold out or been archived. Explore the latest collection instead.
        </p>
        <Link to="/shop" className="mt-8 inline-block">
          <Button>Continue Shopping</Button>
        </Link>
      </div>
    );
  }

  const images = [...product.images].sort((a, b) => a.position - b.position);
  const soldOut = !selectedVariant || selectedVariant.stock <= 0;

  const cartLine = () =>
    selectedVariant && {
      productId: product._id,
      sku: selectedVariant.sku,
      productName: product.name,
      imageUrl: images[imageIndex]?.url ?? '',
      size: selectedVariant.size,
      colorName: selectedVariant.colorName,
      colorHex: selectedVariant.colorHex,
      unitPrice: product.price,
      maxStock: selectedVariant.stock,
    };

  const handleAddToBag = () => {
    const line = cartLine();
    if (!line || soldOut) return;
    addItem(line, quantity);
    toast.success(`${product.name} added to your bag`);
    openCart();
  };

  const handleBuyNow = () => {
    const line = cartLine();
    if (!line || soldOut) return;
    addItem(line, quantity);
    navigate('/checkout');
  };

  const onImageMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setZoomOrigin({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <nav aria-label="Breadcrumb" className="text-xs tracking-wide text-fog uppercase">
        <Link to="/" className="hover:text-rust">Home</Link>
        <span className="mx-2" aria-hidden>/</span>
        <Link to="/shop" className="hover:text-rust">Shop</Link>
        <span className="mx-2" aria-hidden>/</span>
        <Link to={`/shop?category=${encodeURIComponent(product.category)}`} className="hover:text-rust">
          {product.category}
        </Link>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Gallery */}
        <div className="detail-fade">
          <div
            className="group relative cursor-zoom-in overflow-hidden rounded-3xl bg-cream"
            onMouseEnter={() => setZoom(true)}
            onMouseLeave={() => setZoom(false)}
            onMouseMove={onImageMove}
          >
            {images[imageIndex] ? (
              <img
                key={images[imageIndex].url}
                src={images[imageIndex].url}
                alt={images[imageIndex].alt || product.name}
                className="aspect-[3/4] w-full object-cover transition-transform duration-200 ease-out"
                style={{
                  transform: zoom ? 'scale(1.7)' : 'scale(1)',
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                }}
              />
            ) : (
              <div className="flex aspect-[3/4] items-center justify-center text-fog">No image</div>
            )}
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="absolute top-4 left-4 rounded-full bg-sale px-3 py-1 text-[11px] font-bold tracking-widest text-white uppercase">
                Sale
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
              {images.map((image, index) => (
                <button
                  key={image.publicId}
                  type="button"
                  onClick={() => setImageIndex(index)}
                  aria-label={`View image ${index + 1} of ${product.name}`}
                  aria-pressed={imageIndex === index}
                  className={cn(
                    'h-24 w-20 shrink-0 overflow-hidden rounded-xl transition',
                    imageIndex === index ? 'ring-2 ring-rust ring-offset-2' : 'opacity-70 hover:opacity-100',
                  )}
                >
                  <img src={image.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Buy panel */}
        <div className="lg:sticky lg:top-32 lg:self-start">
          <p className="detail-fade text-[11px] font-bold tracking-[0.22em] text-rust uppercase">
            {product.category} · {product.gender}
          </p>
          <h1 className="detail-fade mt-2 font-display text-4xl leading-tight font-semibold text-charcoal sm:text-5xl">
            {product.name}
          </h1>
          <div className="detail-fade mt-3 flex items-center gap-2 text-sm text-fog">
            <Stars rating={product.ratingsAverage} />
            <span>{product.ratingsAverage.toFixed(1)}</span>
            <a href="#reviews" className="underline-offset-2 hover:text-rust hover:underline">
              {product.ratingsCount} review{product.ratingsCount === 1 ? '' : 's'}
            </a>
          </div>
          <div className="detail-fade mt-4">
            <Price product={product} large />
          </div>
          <p className="detail-fade mt-5 leading-relaxed text-charcoal/80">{product.description}</p>

          {/* Color */}
          <div className="detail-fade mt-7">
            <p className="text-sm">
              <span className="font-bold tracking-wide uppercase">Color:</span>{' '}
              <span className="text-fog">{selectedColor}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {colorsForSize.map((color) => {
                const variant = activeVariants.find(
                  (candidate) => candidate.size === selectedSize && candidate.colorName === color.name,
                );
                const out = !variant || variant.stock <= 0;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColor(color.name)}
                    aria-label={`Color ${color.name}${out ? ' (sold out)' : ''}`}
                    aria-pressed={selectedColor === color.name}
                    title={color.name}
                    className={cn(
                      'relative h-10 w-10 overflow-hidden rounded-full border-2 transition',
                      selectedColor === color.name
                        ? 'scale-110 border-rust'
                        : 'border-line hover:border-charcoal/40',
                    )}
                    style={{ backgroundColor: color.hex }}
                  >
                    {out && <span className="absolute top-1/2 left-0 h-px w-full -rotate-45 bg-sale" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size */}
          <div className="detail-fade mt-7">
            <div className="flex items-center justify-between">
              <p className="text-sm">
                <span className="font-bold tracking-wide uppercase">Size:</span>{' '}
                <span className="text-fog">{selectedSize === 'FREE' ? 'One Size' : selectedSize}</span>
              </p>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="flex items-center gap-1.5 text-sm font-semibold text-charcoal underline-offset-4 transition hover:text-rust hover:underline"
              >
                <Ruler className="h-4 w-4" aria-hidden /> Size Guide
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((size) => {
                const available = activeVariants.some(
                  (variant) => variant.size === size && variant.stock > 0,
                );
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!available}
                    onClick={() => {
                      setSelectedSize(size);
                      setQuantity(1);
                    }}
                    aria-pressed={selectedSize === size}
                    aria-label={`Size ${size === 'FREE' ? 'One Size' : size}${available ? '' : ' (sold out)'}`}
                    className={cn(
                      'h-12 min-w-14 rounded-xl border px-3 text-sm font-bold transition',
                      selectedSize === size
                        ? 'border-charcoal bg-charcoal text-alabaster'
                        : 'border-line bg-white hover:border-charcoal',
                      !available && 'cursor-not-allowed opacity-35 line-through hover:border-line',
                    )}
                  >
                    {size === 'FREE' ? 'One' : size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stock state */}
          <p className="detail-fade mt-4 flex items-center gap-2 text-sm font-medium">
            {soldOut ? (
              <span className="text-sale">Sold out in this size and color</span>
            ) : selectedVariant && selectedVariant.stock <= 5 ? (
              <span className="text-amber-600">
                Only {selectedVariant.stock} left in stock — order soon
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden /> In stock,
                ready to ship
              </span>
            )}
            {selectedVariant && (
              <span className="ml-auto font-mono text-[11px] tracking-wide text-fog">
                SKU {selectedVariant.sku}
              </span>
            )}
          </p>

          {/* Qty + CTAs */}
          <div className="detail-fade mt-6 flex flex-wrap items-stretch gap-3">
            <div className="flex items-center rounded-full border border-line bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || soldOut}
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="px-4 py-3 transition hover:text-rust disabled:opacity-30"
              >
                <Minus className="h-4 w-4" aria-hidden />
              </button>
              <span className="min-w-8 text-center font-bold" aria-live="polite">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={soldOut || (selectedVariant !== undefined && quantity >= selectedVariant.stock)}
                onClick={() => setQuantity(quantity + 1)}
                className="px-4 py-3 transition hover:text-rust disabled:opacity-30"
              >
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <Button size="lg" className="flex-1" disabled={soldOut} onClick={handleAddToBag}>
              <ShoppingBag className="h-4 w-4" aria-hidden />
              {soldOut ? 'Sold Out' : 'Add to Bag'}
            </Button>
          </div>
          <Button
            variant="dark"
            size="lg"
            className="mt-3 w-full"
            disabled={soldOut}
            onClick={handleBuyNow}
          >
            <Zap className="h-4 w-4" aria-hidden /> Buy It Now
          </Button>
          <p className="detail-fade mt-2.5 text-center text-xs text-fog">
            {soldOut
              ? 'This combination is sold out — try another size or color above.'
              : `A size is pre-selected for you (currently ${selectedSize === 'FREE' ? 'One Size' : selectedSize} · ${selectedColor}) — tap Add to Bag as-is, or adjust anytime.`}
          </p>

          <ul className="detail-fade mt-6 space-y-2.5 border-t border-line pt-5 text-sm text-fog">
            <li className="flex gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-rust" aria-hidden />
              Kathmandu Valley delivery Rs. 100 · Outside Valley Rs. 200 · Free over Rs. 5,000
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-rust" aria-hidden />
              Pay securely with eSewa, or Cash on Delivery at your door
            </li>
            <li className="flex gap-2.5">
              <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-rust" aria-hidden />
              Every parcel is quality-checked before dispatch
            </li>
          </ul>

          {/* Accordions */}
          <div className="detail-fade mt-7 divide-y divide-line border-y border-line">
            {[
              { title: 'Fabric & Composition', body: product.fabricComposition },
              { title: 'Care Instructions', body: product.careInstructions },
              {
                title: 'Delivery & Payment',
                body: 'Orders ship within 24 hours from Kathmandu. Delivery takes 2–5 days nationwide. Pay online via eSewa (verified at our server before confirmation) or in cash when your parcel arrives.',
              },
            ].map((section) => (
              <details key={section.title} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-charcoal marker:hidden [&::-webkit-details-marker]:hidden">
                  {section.title}
                  <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-fog">{section.body}</p>
              </details>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="mt-20 border-t border-line pt-12">
        <h2 className="font-display text-3xl font-semibold text-charcoal">
          Reviews{' '}
          <span className="text-lg font-normal text-fog">({product.ratingsCount})</span>
        </h2>

        <div className="mt-8 grid gap-10 lg:grid-cols-[380px_1fr]">
          <div>
            {!user ? (
              <div className="rounded-2xl border border-line bg-white p-6 text-center">
                <p className="font-display text-lg font-semibold">Bought this piece?</p>
                <p className="mt-1 text-sm text-fog">
                  Sign in to share your fit and fabric notes with other shoppers.
                </p>
                <Link to={`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`} className="mt-4 inline-block">
                  <Button>Sign In to Review</Button>
                </Link>
              </div>
            ) : hasDeliveredPurchase ? (
              <ReviewForm
                key={reviewFormEditing?._id ?? 'new'}
                productId={product._id}
                editing={reviewFormEditing}
                onDone={() => setEditingReview(null)}
              />
            ) : myOrdersQuery.isLoading ? (
              <Skeleton className="h-56 w-full rounded-2xl" />
            ) : (
              <div className="rounded-2xl border border-line bg-white p-6 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cream text-rust">
                  <BadgeCheck className="h-6 w-6" aria-hidden />
                </span>
                <p className="mt-4 font-display text-lg font-semibold">
                  Reviews unlock after delivery
                </p>
                <p className="mt-1 text-sm leading-relaxed text-fog">
                  {inFlightOrder
                    ? `Your order ${inFlightOrder.orderNumber} containing this piece is on its way. Once it is delivered, you can share your fit and fabric notes here.`
                    : 'Only verified buyers can review — that keeps feedback honest. Buy this piece, receive it, and this form unlocks right away.'}
                </p>
                {inFlightOrder ? (
                  <Link to={`/orders/${inFlightOrder._id}`} className="mt-4 inline-block">
                    <Button variant="outline">Track Your Order</Button>
                  </Link>
                ) : (
                  <Link to="/shop" className="mt-4 inline-block">
                    <Button variant="outline">Shop the Collection</Button>
                  </Link>
                )}
                {user.role !== 'customer' && (
                  <p className="mt-3 text-xs text-fog">
                    Staff accounts can&apos;t place orders — sign in with a customer account to buy and review.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-6">
            {reviewsQuery.isLoading ? (
              <>
                <Skeleton className="h-28 w-full rounded-2xl" />
                <Skeleton className="h-28 w-full rounded-2xl" />
              </>
            ) : reviews.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-fog">
                No reviews yet — be the first to share how it fits.
              </p>
            ) : (
              reviews.map((review) => {
                const isOwn = user?._id === review.user._id;
                return (
                  <article key={review._id} className="rounded-2xl border border-line bg-white p-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream font-display text-base font-bold text-charcoal" aria-hidden>
                        {review.user.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-bold text-charcoal">
                          {review.user.name}
                          {review.isVerifiedPurchase && (
                            <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <BadgeCheck className="h-3 w-3" aria-hidden /> Verified purchase
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-fog">{formatDate(review.createdAt)}</p>
                      </div>
                      <Stars rating={review.rating} className="ml-auto" />
                    </div>
                    {review.title && (
                      <h3 className="mt-4 font-display text-lg font-semibold text-charcoal">{review.title}</h3>
                    )}
                    <p className="mt-1.5 leading-relaxed text-charcoal/85">{review.comment}</p>
                    {isOwn && (
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingReview(review)}
                          className="flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-xs font-bold transition hover:border-charcoal"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={deleteReviewMutation.isPending}
                          onClick={() => deleteReviewMutation.mutate(review._id)}
                          className="flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-xs font-bold text-sale transition hover:border-sale disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
            {reviewsQuery.hasNextPage && (
              <div className="text-center">
                <Button
                  variant="outline"
                  loading={reviewsQuery.isFetchingNextPage}
                  onClick={() => void reviewsQuery.fetchNextPage()}
                >
                  Load more reviews
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-20 border-t border-line pt-12">
          <h2 className="font-display text-3xl font-semibold text-charcoal">You may also like</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />
    </div>
  );
}

export default ProductDetailPage;
