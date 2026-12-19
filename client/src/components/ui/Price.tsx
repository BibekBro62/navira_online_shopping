import { cn } from '@/lib/cn';
import type { Product } from '@/types/api';
import { discountPercent, formatNPR } from '@/utils/format';

export function Price({
  product,
  className,
  large = false,
}: {
  product: Pick<Product, 'price' | 'compareAtPrice'>;
  className?: string;
  large?: boolean;
}) {
  const percent = discountPercent(product);
  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-x-2 gap-y-1', className)}>
      <span className={cn('font-bold text-charcoal', large ? 'text-2xl' : 'text-[15px]')}>
        {formatNPR(product.price)}
      </span>
      {percent > 0 && product.compareAtPrice && (
        <>
          <span className={cn('text-fog line-through', large ? 'text-base' : 'text-[13px]')}>
            {formatNPR(product.compareAtPrice)}
          </span>
          <span className="rounded-full bg-sale px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
            −{percent}%
          </span>
        </>
      )}
    </span>
  );
}

export default Price;
