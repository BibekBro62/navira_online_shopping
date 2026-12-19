/**
 * Client-side mirrors of server catalog constants. Delivery/pricing values
 * below are UX hints only — the server re-quotes authoritatively on every
 * cart preview and checkout (see server .env DELIVERY_* values).
 */

export const BRAND_NAME = 'NAVIRA';

export const PRODUCT_CATEGORIES = [
  'T-Shirts',
  'Shirts',
  'Dresses',
  'Trousers & Jeans',
  'Jackets & Outerwear',
  'Knitwear & Sweaters',
  'Ethnic Wear',
  'Activewear',
  'Accessories',
] as const;

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'FREE'] as const;

export const GENDERS = [
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
  { value: 'unisex', label: 'Unisex' },
  { value: 'kids', label: 'Kids' },
] as const;

export const NEPAL_PROVINCES = [
  'Koshi',
  'Madhesh',
  'Bagmati',
  'Gandaki',
  'Lumbini',
  'Karnali',
  'SudarPaschim',
] as const;

export const FREE_SHIPPING_THRESHOLD_PAISE = 500_000; // NPR 5,000 — server env is authoritative
export const INSIDE_VALLEY_FEE_PAISE = 10_000; // NPR 100 hint
export const OUTSIDE_VALLEY_FEE_PAISE = 20_000; // NPR 200 hint

export const PRODUCT_SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'best-selling', label: 'Best Selling' },
  { value: 'rating', label: 'Top Rated' },
] as const;
