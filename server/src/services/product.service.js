import { LOW_STOCK_THRESHOLD } from '../constants/enums.js';
import Product from '../models/Product.model.js';
import { AppError } from '../utils/AppError.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';
import { slugify } from '../utils/slugify.js';
import mediaService from './media.service.js';

/**
 * Catalog business logic. Public reads only ever expose isActive products;
 * admin reads (prefixed list) include inactive ones. Every returned product
 * is a plain object with totalStock/isLowStock materialised (Mongoose
 * virtuals are bypassed by .lean(), so they are computed explicitly here).
 */

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const SORT_MAP = {
  newest: { createdAt: -1 },
  'price-asc': { price: 1, createdAt: -1 },
  'price-desc': { price: -1, createdAt: -1 },
  'best-selling': { soldCount: -1, createdAt: -1 },
  rating: { ratingsAverage: -1, ratingsCount: -1, createdAt: -1 },
};

export function withStockFields(product) {
  if (!product) return product;
  const totalStock = (product.variants || [])
    .filter((variant) => variant.isActive)
    .reduce((sum, variant) => sum + (variant.stock || 0), 0);
  return {
    ...product,
    totalStock,
    isLowStock: totalStock > 0 && totalStock <= LOW_STOCK_THRESHOLD,
  };
}

async function ensureUniqueSlug(baseValue, excludeId = null) {
  const baseSlug = slugify(baseValue) || 'product';
  let candidate = baseSlug;
  let suffix = 1;
  // eslint-disable-next-line no-await-in-loop -- sequential uniqueness probe
  while (
    await Product.exists({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
  ) {
    suffix += 1;
    candidate = `${baseSlug}-${suffix}`;
  }
  return candidate;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildVariantMatch(query) {
  const variantMatch = { isActive: true };
  if (query.size) variantMatch.size = query.size;
  if (query.color) {
    variantMatch.colorName = { $regex: escapeRegExp(query.color), $options: 'i' };
  }
  if (query.inStock) variantMatch.stock = { $gt: 0 };
  return Object.keys(variantMatch).length > 1
    ? { variants: { $elemMatch: variantMatch } }
    : {};
}

function buildListFilter(query, { publicOnly }) {
  const filter = {};
  if (publicOnly) filter.isActive = true;
  else if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.category) filter.category = query.category;
  if (query.gender) filter.gender = query.gender;
  if (query.featured) filter.isFeatured = true;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
  }
  Object.assign(filter, buildVariantMatch(query));
  if (query.search) filter.$text = { $search: query.search };
  return filter;
}

async function findWithSearchFallback(filter, sort, skip, limit) {
  try {
    const [products, total] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);
    return { products, total };
  } catch (err) {
    // Text index not built yet (fresh DB) → regex fallback keeps search alive.
    if (err?.code !== 27 && !/text index/i.test(err?.message || '')) throw err;
    const { $text, ...rest } = filter;
    const regex = { $regex: escapeRegExp($text.$search), $options: 'i' };
    const fallbackFilter = {
      ...rest,
      $or: [{ name: regex }, { description: regex }, { category: regex }, { tags: regex }],
    };
    const [products, total] = await Promise.all([
      Product.find(fallbackFilter).sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(fallbackFilter),
    ]);
    return { products, total };
  }
}

async function listProductsInternal(query, options) {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildListFilter(query, options);
  const sort = SORT_MAP[query.sort] || SORT_MAP.newest;
  const { products, total } = await findWithSearchFallback(filter, sort, skip, limit);
  return {
    products: products.map(withStockFields),
    pagination: paginationMeta(total, page, limit),
  };
}

export async function listProducts(query) {
  return listProductsInternal(query, { publicOnly: true });
}

export async function listProductsAdmin(query) {
  return listProductsInternal(query, { publicOnly: false });
}

function findByIdentifier(identifier) {
  return OBJECT_ID_REGEX.test(identifier)
    ? Product.findById(identifier)
    : Product.findOne({ slug: identifier });
}

export async function getProduct(identifier, { admin = false } = {}) {
  const product = await findByIdentifier(identifier).lean();
  if (!product || (!admin && !product.isActive)) {
    throw AppError.notFound('Product not found');
  }
  return withStockFields(product);
}

export async function getProductDetail(identifier) {
  const product = await getProduct(identifier);
  const related = await Product.find({
    isActive: true,
    category: product.category,
    _id: { $ne: product._id },
  })
    .sort({ soldCount: -1, createdAt: -1 })
    .limit(8)
    .lean();
  return { product, related: related.map(withStockFields) };
}

const PRODUCT_FIELDS = [
  'name',
  'description',
  'brand',
  'fabricComposition',
  'careInstructions',
  'category',
  'gender',
  'price',
  'compareAtPrice',
  'variants',
  'tags',
  'isFeatured',
  'isActive',
];

function normalizeImages(images) {
  const sorted = [...images].sort((a, b) => (a.position || 0) - (b.position || 0));
  let primarySeen = false;
  return sorted.map((image, index) => {
    const isPrimary = !primarySeen && image.isPrimary ? true : !primarySeen && index === 0;
    if (isPrimary) primarySeen = true;
    return { ...image, isPrimary: Boolean(isPrimary), position: index };
  });
}

function mapDuplicateKeyError(err) {
  if (err?.code !== 11000) return null;
  const keys = Object.keys(err.keyPattern || err.keyValue || {});
  if (keys.some((key) => key.includes('variants.sku') || key.includes('sku'))) {
    return AppError.conflict('A variant with this SKU already exists', [
      { field: 'variants.sku', message: 'SKU must be globally unique' },
    ]);
  }
  if (keys.includes('slug')) {
    return AppError.conflict('A product with this slug already exists', [
      { field: 'slug', message: 'Slug must be unique' },
    ]);
  }
  return AppError.conflict('Duplicate value violates a unique constraint');
}

export async function createProduct(payload, files = [], userId) {
  if (!files || files.length === 0) {
    throw AppError.badRequest('At least one product image is required');
  }

  const uploaded = await mediaService.uploadImages(files);
  try {
    const slug = await ensureUniqueSlug(payload.slug || payload.name);
    const productData = { slug, images: normalizeImages(uploaded), createdBy: userId };
    for (const field of PRODUCT_FIELDS) {
      if (payload[field] !== undefined) productData[field] = payload[field];
    }
    const created = await Product.create(productData);
    return withStockFields(created.toObject());
  } catch (err) {
    await mediaService.deleteImages(uploaded.map((image) => image.publicId)).catch(() => {});
    throw mapDuplicateKeyError(err) || err;
  }
}

export async function updateProduct(productId, payload, files = [], removedImagePublicIds = []) {
  const product = await Product.findById(productId);
  if (!product) throw AppError.notFound('Product not found');

  const uploaded = files?.length ? await mediaService.uploadImages(files) : [];

  try {
    for (const field of PRODUCT_FIELDS) {
      if (payload[field] !== undefined) product[field] = payload[field];
    }
    if (payload.slug) {
      product.slug = await ensureUniqueSlug(payload.slug, product._id);
    }
    if (removedImagePublicIds.length > 0) {
      const removed = new Set(removedImagePublicIds);
      product.images = product.images.filter((image) => !removed.has(image.publicId));
    }
    if (uploaded.length > 0) {
      const basePosition = product.images.length;
      product.images.push(
        ...uploaded.map((image, index) => ({ ...image, position: basePosition + index })),
      );
    }
    product.images = normalizeImages(product.images);
    await product.save();
  } catch (err) {
    await mediaService.deleteImages(uploaded.map((image) => image.publicId)).catch(() => {});
    throw mapDuplicateKeyError(err) || err;
  }

  // Removed assets are destroyed only after the DB write succeeds.
  await mediaService.deleteImages(removedImagePublicIds).catch(() => {});
  return withStockFields(product.toObject());
}

/**
 * Archive (soft-delete): the product disappears from the storefront but
 * order/review history keeps a valid reference. Hard deletion is avoided
 * deliberately — snapshots already freeze order data, but reviews and
 * analytics still point at the product row.
 */
export async function archiveProduct(productId) {
  const archived = await Product.findByIdAndUpdate(
    productId,
    { $set: { isActive: false, isFeatured: false } },
    { returnDocument: 'after' },
  ).lean();
  if (!archived) throw AppError.notFound('Product not found');
  return withStockFields(archived);
}

/** Variants at/below the low-stock threshold (admin dashboard alerts). */
export async function listLowStockProducts(limit = 20) {
  return Product.aggregate([
    { $match: { isActive: true } },
    { $unwind: '$variants' },
    {
      $match: {
        'variants.isActive': true,
        'variants.stock': { $lte: LOW_STOCK_THRESHOLD },
      },
    },
    { $sort: { 'variants.stock': 1, name: 1 } },
    { $limit: Math.min(Math.max(1, limit), 100) },
    {
      $project: {
        _id: 0,
        productId: '$_id',
        name: 1,
        slug: 1,
        sku: '$variants.sku',
        size: '$variants.size',
        colorName: '$variants.colorName',
        colorHex: '$variants.colorHex',
        stock: '$variants.stock',
      },
    },
  ]);
}

export const productService = {
  listProducts,
  listProductsAdmin,
  getProduct,
  getProductDetail,
  createProduct,
  updateProduct,
  archiveProduct,
  listLowStockProducts,
  withStockFields,
};
export default productService;
