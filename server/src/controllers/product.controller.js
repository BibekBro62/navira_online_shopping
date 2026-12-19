import productService from '../services/product.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

export const listProducts = asyncHandler(async (req, res) => {
  const { products, pagination } = await productService.listProducts(req.validated.query);
  return sendSuccess(res, 200, 'Products fetched successfully', { products, pagination });
});

export const getProduct = asyncHandler(async (req, res) => {
  const { product, related } = await productService.getProductDetail(
    req.validated.params.identifier,
  );
  return sendSuccess(res, 200, 'Product fetched successfully', { product, related });
});

export const adminListProducts = asyncHandler(async (req, res) => {
  const { products, pagination } = await productService.listProductsAdmin(req.validated.query);
  return sendSuccess(res, 200, 'Products fetched successfully', { products, pagination });
});

export const adminGetProduct = asyncHandler(async (req, res) => {
  const product = await productService.getProduct(req.validated.params.productId, { admin: true });
  return sendSuccess(res, 200, 'Product fetched successfully', { product });
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(
    req.validated.body.payload,
    req.files || [],
    req.user._id,
  );
  return sendSuccess(res, 201, 'Product created successfully', { product });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.validated.params.productId,
    req.validated.body.payload,
    req.files || [],
    req.validated.body.removedImages || [],
  );
  return sendSuccess(res, 200, 'Product updated successfully', { product });
});

export const archiveProduct = asyncHandler(async (req, res) => {
  const product = await productService.archiveProduct(req.validated.params.productId);
  return sendSuccess(res, 200, 'Product archived successfully', { product });
});

export const adminLowStockProducts = asyncHandler(async (req, res) => {
  const limit = Number.parseInt(req.query.limit, 10) || 20;
  const lowStock = await productService.listLowStockProducts(limit);
  return sendSuccess(res, 200, 'Low-stock products fetched successfully', { lowStock });
});
