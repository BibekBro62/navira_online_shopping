import api, { unwrap } from '@/lib/axios';
import type { Pagination, Review } from '@/types/api';

export async function listReviews(
  productIdentifier: string,
  page = 1,
  limit = 10,
): Promise<{ reviews: Review[]; pagination: Pagination }> {
  return unwrap(
    api.get(`/products/${encodeURIComponent(productIdentifier)}/reviews`, {
      params: { page, limit },
    }),
  );
}

export async function createReview(payload: {
  productId: string;
  rating: number;
  title?: string;
  comment: string;
}): Promise<Review> {
  const { review } = await unwrap<{ review: Review }>(api.post('/reviews', payload));
  return review;
}

export async function updateReview(
  reviewId: string,
  payload: { rating?: number; title?: string; comment?: string },
): Promise<Review> {
  const { review } = await unwrap<{ review: Review }>(
    api.patch(`/reviews/${reviewId}`, payload),
  );
  return review;
}

export async function deleteReview(reviewId: string): Promise<void> {
  await api.delete(`/reviews/${reviewId}`);
}
