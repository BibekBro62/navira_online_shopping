import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ChevronLeft, ChevronRight, Pencil, Plus, Star } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { adminListProducts, archiveProduct, patchProductFields } from '@/services/admin.service';
import { formatNPR } from '@/utils/format';

export function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('');
  const [page, setPage] = useState(1);
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', { search, activeFilter, page }],
    queryFn: () =>
      adminListProducts({
        search: search || undefined,
        isActive: activeFilter === '' ? undefined : activeFilter === 'true',
        page,
        limit: 20,
        sort: 'newest',
      }),
  });
  const products = productsQuery.data?.products ?? [];
  const pagination = productsQuery.data?.pagination;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    void queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const toggleFeatured = useMutation({
    mutationFn: (product: { _id: string; isFeatured: boolean }) =>
      patchProductFields(product._id, { isFeatured: !product.isFeatured }),
    onSuccess: (_data, product) => {
      toast.success(product.isFeatured ? 'Removed from featured' : 'Marked as featured');
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const archiveMutation = useMutation({
    mutationFn: (productId: string) => archiveProduct(productId),
    onSuccess: () => {
      toast.success('Product archived — hidden from the storefront');
      setArchiveId(null);
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.22em] text-admin-indigo uppercase">Catalog</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-slate-900">Products</h1>
          <p className="mt-1 text-sm text-slate-500">Variants, stock, images and visibility.</p>
        </div>
        <Link to="/admin/products/new">
          <Button className="bg-admin-indigo hover:bg-admin-indigo-deep">
            <Plus className="h-4 w-4" aria-hidden /> New Product
          </Button>
        </Link>
      </div>

      <form onSubmit={submitSearch} className="mt-7 flex flex-wrap gap-3">
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name, category or tag…"
          aria-label="Search products"
          className="min-w-56 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo sm:max-w-sm"
        />
        <select
          value={activeFilter}
          onChange={(event) => {
            setActiveFilter(event.target.value as '' | 'true' | 'false');
            setPage(1);
          }}
          aria-label="Filter by status"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold shadow-sm outline-none focus:border-admin-indigo"
        >
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Archived</option>
        </select>
        <Button type="submit" variant="dark" className="bg-admin-indigo hover:bg-admin-indigo-deep">
          Search
        </Button>
      </form>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Product list">
        {productsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-2xl font-semibold text-slate-800">No products found</p>
            <p className="mt-1 text-sm text-slate-400">Try a different search or create the first piece.</p>
            <Link to="/admin/products/new" className="mt-5 inline-block">
              <Button className="bg-admin-indigo hover:bg-admin-indigo-deep">Create Product</Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-admin-canvas text-[11px] tracking-wider text-slate-400 uppercase">
                    <th className="px-5 py-3.5 font-bold">Product</th>
                    <th className="px-5 py-3.5 font-bold">Category</th>
                    <th className="px-5 py-3.5 font-bold">Price</th>
                    <th className="px-5 py-3.5 font-bold">Stock</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => {
                    const image =
                      product.images.find((item) => item.isPrimary)?.url ??
                      product.images[0]?.url;
                    const confirmingArchive = archiveId === product._id;
                    return (
                      <tr key={product._id} className="border-b border-slate-50 last:border-0 hover:bg-admin-canvas">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3.5">
                            <img
                              src={image}
                              alt=""
                              loading="lazy"
                              className="h-14 w-11 rounded-lg object-cover"
                            />
                            <div className="min-w-0">
                              <Link
                                to={`/admin/products/${product._id}/edit`}
                                className="block truncate font-bold text-slate-800 hover:text-admin-indigo"
                              >
                                {product.name}
                              </Link>
                              <span className="block truncate text-xs text-slate-400">
                                /{product.slug} · {product.variants.length} variant(s)
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {product.category}
                          <span className="block text-xs text-slate-400 capitalize">{product.gender}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-bold text-slate-800">{formatNPR(product.price)}</span>
                          {product.compareAtPrice && product.compareAtPrice > product.price && (
                            <span className="block text-xs text-slate-400 line-through">
                              {formatNPR(product.compareAtPrice)}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-semibold text-slate-700">{product.totalStock}</span>
                          {product.isLowStock && (
                            <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              LOW
                            </span>
                          )}
                          {product.totalStock <= 0 && product.isActive && (
                            <span className="ml-2 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              OUT
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                              product.isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-50 text-slate-500',
                            )}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                            {product.isActive ? 'Active' : 'Archived'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={toggleFeatured.isPending}
                              onClick={() => toggleFeatured.mutate(product)}
                              aria-label={product.isFeatured ? `Unfeature ${product.name}` : `Feature ${product.name}`}
                              title={product.isFeatured ? 'Remove from featured' : 'Mark featured'}
                              className="rounded-full p-2 transition hover:bg-amber-50"
                            >
                              <Star
                                className={cn(
                                  'h-[18px] w-[18px]',
                                  product.isFeatured
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300',
                                )}
                                aria-hidden
                              />
                            </button>
                            <Link
                              to={`/admin/products/${product._id}/edit`}
                              aria-label={`Edit ${product.name}`}
                              className="rounded-full p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-admin-indigo"
                            >
                              <Pencil className="h-[18px] w-[18px]" aria-hidden />
                            </Link>
                            {product.isActive &&
                              (confirmingArchive ? (
                                <button
                                  type="button"
                                  disabled={archiveMutation.isPending}
                                  onClick={() => archiveMutation.mutate(product._id)}
                                  className="rounded-full bg-sale px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sale/90 disabled:opacity-50"
                                >
                                  Confirm?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setArchiveId(product._id)}
                                  aria-label={`Archive ${product.name}`}
                                  title="Archive product"
                                  className="rounded-full p-2 text-slate-500 transition hover:bg-rose-50 hover:text-sale"
                                >
                                  <Archive className="h-[18px] w-[18px]" aria-hidden />
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                <p className="text-sm text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} · {pagination.total} products
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage(page - 1)}
                    className="rounded-full border border-slate-200 bg-white p-2.5 transition hover:border-slate-400 disabled:opacity-30"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage(page + 1)}
                    className="rounded-full border border-slate-200 bg-white p-2.5 transition hover:border-slate-400 disabled:opacity-30"
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default AdminProductsPage;
