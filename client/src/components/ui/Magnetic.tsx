import { useEffect, useRef, type ReactNode } from 'react';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap } from '@/lib/gsap';
import { cn } from '@/lib/cn';

/**
 * Magnetic hover: the wrapped CTA drifts subtly toward the cursor and snaps
 * back on leave (GPU transform only). Disabled on touch pointers and when
 * the user prefers reduced motion.
 */
export function Magnetic({
  children,
  className,
  strength = 0.32,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const xTo = gsap.quickTo(element, 'x', { duration: 0.45, ease: 'power3' });
    const yTo = gsap.quickTo(element, 'y', { duration: 0.45, ease: 'power3' });

    const onMove = (event: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      xTo((event.clientX - (rect.left + rect.width / 2)) * strength);
      yTo((event.clientY - (rect.top + rect.height / 2)) * strength);
    };
    const onLeave = () => {
      xTo(0);
      yTo(0);
    };

    element.addEventListener('mousemove', onMove);
    element.addEventListener('mouseleave', onLeave);
    return () => {
      element.removeEventListener('mousemove', onMove);
      element.removeEventListener('mouseleave', onLeave);
      gsap.set(element, { x: 0, y: 0 });
    };
  }, [reducedMotion, strength]);

  return (
    <div ref={ref} className={cn('inline-block', className)}>
      {children}
    </div>
  );
}

export default Magnetic;
