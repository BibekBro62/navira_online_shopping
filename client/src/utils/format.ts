import type { Product } from '@/types/api';

/** 149900 → "1,499.00" (display helper for paisa amounts). */
export function formatPaisaAmount(paisa: number): string {
  return (paisa / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** 149900 → "Rs. 1,499.00" (display prefix; amounts remain paisa internally) */
export function formatNPR(paisa: number | null | undefined): string {
  if (paisa === null || paisa === undefined) return '—';
  return `Rs. ${formatPaisaAmount(paisa)}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function discountPercent(product: Pick<Product, 'price' | 'compareAtPrice'>): number {
  if (!product.compareAtPrice || product.compareAtPrice <= product.price) return 0;
  return Math.round((1 - product.price / product.compareAtPrice) * 100);
}

export function primaryImage(product: Pick<Product, 'images'>): string {
  return (
    product.images.find((image) => image.isPrimary)?.url || product.images[0]?.url || ''
  );
}
