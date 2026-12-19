import { Star } from 'lucide-react';

import { cn } from '@/lib/cn';

export function Stars({
  rating,
  size = 14,
  className,
}: {
  rating: number;
  size?: number;
  className?: string;
}) {
  const filled = Math.round(rating);
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          style={{ width: size, height: size }}
          className={
            index < filled
              ? 'fill-amber-400 text-amber-400'
              : 'fill-charcoal/10 text-charcoal/10'
          }
          aria-hidden
        />
      ))}
    </span>
  );
}

export default Stars;
