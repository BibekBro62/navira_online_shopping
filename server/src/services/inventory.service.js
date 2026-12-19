import Product from '../models/Product.model.js';
import { AppError } from '../utils/AppError.js';

/**
 * Atomic per-variant stock effects — the anti-overselling core.
 *
 * reserve: a single conditional update decrements stock ONLY if enough
 * remains, so two simultaneous checkouts cannot both succeed against the
 * last unit. soldCount moves in the same atomic update.
 * release: the exact inverse, invoked by order.service exactly once per
 * order (guarded by Order.stockDeducted / stockRestored flags).
 */

export async function reserveStockItem(productId, sku, quantity) {
  // Single $elemMatch is essential: separate 'variants.sku' / 'variants.stock'
  // dot-conditions can match DIFFERENT array elements, silently bypassing
  // the stock guard. $elemMatch forces sku+active+stock onto ONE variant,
  // and the positional $ binds to that same variant for the $inc.
  const updated = await Product.findOneAndUpdate(
    {
      _id: productId,
      variants: {
        $elemMatch: { sku, isActive: true, stock: { $gte: quantity } },
      },
    },
    { $inc: { 'variants.$.stock': -quantity, soldCount: quantity } },
    { returnDocument: 'after' },
  );

  if (!updated) {
    const product = await Product.findById(productId).lean();
    const variant = product?.variants?.find((candidate) => candidate.sku === sku);
    if (variant) {
      throw AppError.conflict(
        `Insufficient stock for "${product.name}" (${sku}): requested ${quantity}, available ${variant.stock}`,
      );
    }
    throw AppError.conflict(`Variant ${sku} is no longer available`);
  }
  return updated;
}

export async function releaseStockItem(productId, sku, quantity) {
  await Product.findOneAndUpdate(
    { _id: productId, 'variants.sku': sku },
    { $inc: { 'variants.$.stock': quantity, soldCount: -quantity } },
  );
}

/**
 * Reserve lines sequentially; on any failure, release everything reserved so
 * far before rethrowing (compensating rollback — no multi-doc transaction,
 * so this also works on a standalone mongod).
 */
export async function reserveStock(items) {
  const reserved = [];
  try {
    for (const item of items) {
      const line = {
        productId: item.product,
        sku: item.variantSku,
        quantity: item.quantity,
      };
      await reserveStockItem(line.productId, line.sku, line.quantity);
      reserved.push(line);
    }
    return reserved;
  } catch (err) {
    await releaseStock(reserved).catch(() => {});
    throw err;
  }
}

export async function releaseStock(lines) {
  for (const line of lines) {
    const productId = line.productId || line.product;
    const sku = line.sku || line.variantSku;
    await releaseStockItem(productId, sku, line.quantity).catch((err) =>
      console.error('Stock release failed:', err),
    );
  }
}

export const inventoryService = {
  reserveStockItem,
  releaseStockItem,
  reserveStock,
  releaseStock,
};
export default inventoryService;
