import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, ChevronLeft, ChevronRight, Eye, EyeOff, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Skeleton } from '@/components/ui/Skeleton';
import { Stars } from '@/components/ui/Stars';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { adminListReviews, setReviewVisibility } from '@/services/admin.service';
import { deleteReview } from '@/services/review.service';
import { formatDate } from '@/utils/format';

export function AdminReviewsPage() {
  const queryClient = useQueryClient();
  const [visibility, setVisibility] = useState<'' | 'true' | 'false'>('');
  const [page, setPage] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const reviewsQuery = useQuery({
    queryKey: ['admin', 'reviews', { visibility, page }],
    queryFn: () =>
      adminListReviews({
        isVisible: visibility === '' ? undefined : visibility === 'true',
        page,
        limit: 20,
      }),
  });
  const reviews = reviewsQuery.data?.reviews ?? [];
  const pagination = reviewsQuery.data?.pagination;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
    void queryClient.invalidateQueries({ queryKey: ['product'] });
    void queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const visibilityMutation = useMutation({
    mutationFn: ({ id, isVisible }: { id: string; isVisible: boolean }) =>
      setReviewVisibility(id, isVisible),
    onSuccess: (_data, variables) => {
      toast.success(variables.isVisible ? 'Review is now visible' : 'Review hidden from the storefront');
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (reviewId: string) => deleteReview(reviewId),
    onSuccess: () => {
      toast.success('Review deleted');
      setConfirmDeleteId(null);
      invalidate();
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  return (
    <div>
      <p className="text-[11px] font-bold tracking-[0.22em] text-admin-indigo uppercase">Moderation</p>
      <h1 className="mt-1 font-display text-4xl font-semibold text-slate-900">Reviews</h1>
      <p className="mt-1 text-sm text-slate-500">
        Every storefront review lives here. Hiding a review removes it publicly and recalculates the product rating.
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <select
          value={visibility}
          onChange={(event) => { setVisibility(event.target.value as '' | 'true' | 'false'); setPage(1); }}
          aria-label="Filter by visibility"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold shadow-sm outline-none focus:border-admin-indigo"
        >
          <option value="">All reviews</option>
          <option value="true">Visible</option>
          <option value="false">Hidden</option>
        </select>
        <p className="text-sm text-slate-500">
          {pagination ? `${pagination.total} review${pagination.total === 1 ? '' : 's'}` : ''}
        </p>
      </div>

      <section className="mt-6 space-y-4" aria-label="Reviews list">
        {reviewsQuery.isLoading ? (
          <>
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </>
        ) : reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-400">
            No reviews match this filter.
          </div>
        ) : (
          reviews.map((review) => {
            const product = typeof review.product === 'object' ? review.product : null;
            const reviewer = typeof review.user === 'object' ? review.user : null;
            const confirmingDelete = confirmDeleteId === review._id;
            return (
              <article
                key={review._id}
                className={cn(
                  'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6',
                  !review.isVisible && 'opacity-70',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 font-display font-bold text-admin-indigo" aria-hidden>
                      {(reviewer?.name ?? '?').charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-800">
                        {reviewer?.name ?? 'Customer'}
                        {review.isVerifiedPurchase && (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <BadgeCheck className="h-3 w-3" aria-hidden /> Verified purchase
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400">
                        {reviewer?.email ?? ''} · {formatDate(review.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {review.isVisible ? (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">Visible</span>
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-500">Hidden</span>
                    )}
                    <Stars rating={review.rating} size={13} />
                  </div>
                </div>

                {product ? (
                  <Link
                    to={`/admin/products/${product._id}/edit`}
                    className="mt-3 inline-block text-sm font-bold text-admin-indigo hover:underline"
                  >
                    {product.name}
                  </Link>
                ) : null}
                {review.title && (
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">{review.title}</h3>
                )}
                <p className="mt-1 leading-relaxed text-slate-600">{review.comment}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={visibilityMutation.isPending}
                    onClick={() => visibilityMutation.mutate({ id: review._id, isVisible: !review.isVisible })}
                    className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-admin-indigo hover:text-admin-indigo disabled:opacity-40"
                  >
                    {review.isVisible ? (
                      <><EyeOff className="h-3.5 w-3.5" aria-hidden /> Hide Review</>
                    ) : (
                      <><Eye className="h-3.5 w-3.5" aria-hidden /> Show Review</>
                    )}
                  </button>
                  {confirmingDelete ? (
                    <>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(review._id)}
                        className="rounded-full bg-sale px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-sale/90 disabled:opacity-40"
                      >
                        Confirm Delete
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100">
                        Keep
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(review._id)}
                      className="flex items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {pagination && pagination.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button type="button" disabled={!pagination.hasPrevPage} onClick={() => setPage(page - 1)} className="rounded-full border border-slate-200 bg-white p-2.5 transition hover:border-slate-400 disabled:opacity-30" aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <span className="text-sm font-semibold text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button type="button" disabled={!pagination.hasNextPage} onClick={() => setPage(page + 1)} className="rounded-full border border-slate-200 bg-white p-2.5 transition hover:border-slate-400 disabled:opacity-30" aria-label="Next page">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

export default AdminReviewsPage;
