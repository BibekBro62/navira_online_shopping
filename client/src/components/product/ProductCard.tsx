import { Link } from 'react-router';

import { Price } from '@/components/ui/Price';
import { Stars } from '@/components/ui/Stars';
import { cn } from '@/lib/cn';
import type { Product } from '@/types/api';
import { primaryImage } from '@/utils/format';

function isNew(product: Product): boolean {
  const ageMs = Date.now() - new Date(product.createdAt).getTime();
  return ageMs >= 0 && ageMs < 30 * 24 * 60 * 60 * 1000;
}

/**
 * Display-only card: shoppers click through to the product page to choose
 * size/color and use Add to Bag there. No add-to-cart happens from cards.
 */
export function ProductCard({ product }: { product: Product }) {
  const image = primaryImage(product);
  const soldOut = product.totalStock <= 0;

  return (
    <article className="group" aria-label={product.name}>
      <div className="relative overflow-hidden rounded-2xl bg-cream transition-all duration-500 group-hover:shadow-[0_24px_50px_-16px_rgba(15,15,17,0.28)]">
        <Link to={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            className={cn(
              'aspect-[3/4] w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110',
              soldOut && 'opacity-60 saturate-0',
            )}
          />
        </Link>

        {isNew(product) && !soldOut && (
          <span className="absolute top-3 left-3 rounded-full bg-obsidian px-2.5 py-1 text-[10px] font-bold tracking-widest text-alabaster uppercase">
            New
          </span>
        )}
        {soldOut && (
          <span className="absolute top-3 left-3 rounded-full bg-charcoal px-2.5 py-1 text-[10px] font-bold tracking-widest text-white uppercase">
            Sold Out
          </span>
        )}
      </div>

      <div className="space-y-1 px-1 pt-4">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-fog uppercase">
          {product.category} · {product.gender}
        </p>
        <Link
          to={`/product/${product.slug}`}
          className="line-clamp-1 font-display text-lg leading-snug font-semibold text-charcoal transition-colors hover:text-rust"
        >
          {product.name}
        </Link>
        {product.ratingsCount > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-fog">
            <Stars rating={product.ratingsAverage} size={12} />
            <span>
              {product.ratingsAverage.toFixed(1)} ({product.ratingsCount})
            </span>
          </p>
        )}
        <Price product={product} className="pt-0.5" />
      </div>
    </article>
  );
}

export default ProductCard;
