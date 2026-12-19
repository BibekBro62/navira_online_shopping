import { env } from '../config/env.js';
import Product from '../models/Product.model.js';
import { AppError } from '../utils/AppError.js';
import { toPaisa } from '../utils/money.js';

/**
 * Shared cart/order pricing. Clients send only { productId, sku, quantity };
 * names, variant details and prices are ALWAYS re-derived from MongoDB here,
 * so a tampered client payload cannot influence amounts.
 */

const KATHMANDU_VALLEY_DISTRICTS = new Set(['kathmandu', 'lalitpur', 'bhaktapur']);

function normalizeSku(sku) {
  return String(sku || '').trim().toUpperCase();
}

/** Merge duplicate lines (same product+SKU) by summing quantities. */
export function mergeCartItems(items = []) {
  const merged = new Map();
  for (const item of items) {
    const sku = normalizeSku(item.sku);
    const key = `${item.productId}:${sku}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      merged.set(key, { productId: String(item.productId), sku, quantity: item.quantity });
    }
  }
  return [...merged.values()];
}

function primaryImageUrl(product) {
  const images = product.images || [];
  return images.find((image) => image.isPrimary)?.url || images[0]?.url || '';
}

/**
 * Validates every line against the catalog and builds priced snapshots.
 * Throws 404 (unknown/inactive product), 400 (unknown/inactive variant) or
 * 409 (insufficient stock) with a human-readable reason.
 */
export async function loadPricedItems(rawItems) {
  const merged = mergeCartItems(rawItems);
  if (merged.length === 0) {
    throw AppError.badRequest('Cart is empty');
  }

  const productIds = [...new Set(merged.map((item) => item.productId))];
  const products = await Product.find({ _id: { $in: productIds } }).lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));

  const items = [];
  let subtotal = 0;

  for (const item of merged) {
    const product = byId.get(item.productId);
    if (!product || !product.isActive) {
      throw AppError.notFound(`Product not found or unavailable: ${item.productId}`);
    }
    const variant = (product.variants || []).find(
      (candidate) => candidate.sku === item.sku && candidate.isActive,
    );
    if (!variant) {
      throw AppError.badRequest(
        `Variant ${item.sku} is not available for "${product.name}"`,
      );
    }
    if (item.quantity > variant.stock) {
      throw AppError.conflict(
        `Insufficient stock for "${product.name}" (${variant.size} / ${variant.colorName}): ` +
          `requested ${item.quantity}, available ${variant.stock}`,
      );
    }

    const lineTotal = product.price * item.quantity;
    subtotal += lineTotal;
    items.push({
      product: product._id,
      variantSku: variant.sku,
      productName: product.name,
      imageUrl: primaryImageUrl(product),
      size: variant.size,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      quantity: item.quantity,
      unitPrice: product.price,
      lineTotal,
      availableStock: variant.stock,
    });
  }

  return { items, subtotal };
}

/** Kathmandu Valley = Bagmati Province + the three valley districts. */
export function isInsideKathmanduValley(address) {
  if (!address) return false;
  const district = String(address.district || '').trim().toLowerCase();
  return address.province === 'Bagmati' && KATHMANDU_VALLEY_DISTRICTS.has(district);
}

/**
 * Delivery fee in paisa. Free shipping once the DISCOUNTED subtotal reaches
 * the configured threshold; otherwise valley vs outside-valley flat rates.
 * Returns deliveryFee: null when no address zone is known yet (cart preview).
 */
export function calcDeliveryFee({ subtotal, discountAmount = 0, address }) {
  const insideValley = address ? isInsideKathmanduValley(address) : null;
  if (!address) {
    return { deliveryFee: null, isInsideValley: null, freeShippingApplied: false };
  }
  const discountedSubtotal = subtotal - discountAmount;
  if (discountedSubtotal >= toPaisa(env.FREE_SHIPPING_THRESHOLD)) {
    return { deliveryFee: 0, isInsideValley: insideValley, freeShippingApplied: true };
  }
  const feeNpr = insideValley
    ? env.DELIVERY_INSIDE_VALLEY_FEE
    : env.DELIVERY_OUTSIDE_VALLEY_FEE;
  return { deliveryFee: toPaisa(feeNpr), isInsideValley: insideValley, freeShippingApplied: false };
}

export const pricingService = { loadPricedItems, calcDeliveryFee, isInsideKathmanduValley, mergeCartItems };
export default pricingService;
