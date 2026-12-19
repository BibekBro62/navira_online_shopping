/**
 * Single source of truth for enumerations shared by Mongoose schemas,
 * Zod validators (Phase 2/3), services and API responses.
 * Keep string VALUES stable — they are persisted in MongoDB and sent to clients.
 */

export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  ADMIN: 'admin',
  SUPERADMIN: 'superadmin',
});
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const GENDERS = Object.freeze(['men', 'women', 'unisex', 'kids']);

export const PRODUCT_CATEGORIES = Object.freeze([
  'T-Shirts',
  'Shirts',
  'Dresses',
  'Trousers & Jeans',
  'Jackets & Outerwear',
  'Knitwear & Sweaters',
  'Ethnic Wear',
  'Activewear',
  'Accessories',
]);

/** FREE covers one-size items (accessories, belts, caps). */
export const SIZES = Object.freeze(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'FREE']);

/** Canonical order-lifecycle order — used by the customer tracking stepper. */
export const ORDER_STATUSES = Object.freeze([
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);

export const PAYMENT_METHODS = Object.freeze({
  ESEWA: 'ESEWA',
  COD: 'COD',
});
export const PAYMENT_METHOD_VALUES = Object.freeze(Object.values(PAYMENT_METHODS));

export const PAYMENT_STATUSES = Object.freeze(['PENDING', 'PAID', 'FAILED', 'REFUNDED']);

export const COUPON_DISCOUNT_TYPES = Object.freeze({
  PERCENTAGE: 'PERCENTAGE',
  FLAT: 'FLAT',
});
export const COUPON_DISCOUNT_TYPE_VALUES = Object.freeze(
  Object.values(COUPON_DISCOUNT_TYPES),
);

/**
 * Nepal provinces used in structured delivery addresses.
 * District/municipality stay free-text (75 districts change boundaries rarely,
 * and hard-coding them would rot); province is the enum because delivery-zone
 * pricing keys off it.
 */
export const NEPAL_PROVINCES = Object.freeze([
  'Koshi',
  'Madhesh',
  'Bagmati',
  'Gandaki',
  'Lumbini',
  'Karnali',
  'SudarPaschim',
]);

/** Nepali mobile: optional +977 prefix, then 98[01678]… (10 digits starting 9[678]). */
export const NEPAL_MOBILE_REGEX = /^(?:\+977[- ]?)?9[678]\d{8}$/;

export const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{6})$/;

/** Total variant stock at/below this (and > 0 / == 0) triggers admin alerts. */
export const LOW_STOCK_THRESHOLD = 5;
