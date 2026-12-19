import api, { unwrap } from '@/lib/axios';
import type { Pagination, Product } from '@/types/api';

export interface ProductListParams {
  category?: string;
  gender?: string;
  size?: string;
  color?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  inStock?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface ProductListResult {
  products: Product[];
  pagination: Pagination;
}

export async function listProducts(params: ProductListParams = {}): Promise<ProductListResult> {
  return unwrap<ProductListResult>(api.get('/products', { params }));
}

export async function getProduct(identifier: string): Promise<{
  product: Product;
  related: Product[];
}> {
  return unwrap(api.get(`/products/${encodeURIComponent(identifier)}`));
}
