import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';

import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'esewa' | 'white';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-rust text-white shadow-sm hover:bg-rust-deep hover:shadow-lg',
  dark: 'bg-obsidian text-alabaster shadow-sm hover:bg-charcoal hover:shadow-lg',
  outline:
    'border border-charcoal/30 bg-transparent text-charcoal hover:border-charcoal hover:bg-charcoal hover:text-alabaster',
  ghost: 'bg-transparent text-charcoal hover:bg-charcoal/5',
  esewa: 'bg-esewa text-white shadow-sm hover:bg-esewa-deep hover:shadow-lg',
  white: 'bg-alabaster text-obsidian shadow-sm hover:bg-cream hover:shadow-lg',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[11px] uppercase tracking-[0.14em]',
  md: 'h-11 px-6 text-sm',
  lg: 'h-[52px] px-8 text-sm uppercase tracking-[0.14em]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled, className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        !disabled && !loading && 'hover:-translate-y-0.5',
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export default Button;
