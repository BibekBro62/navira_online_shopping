import productService from '../services/product.service.js';
import reviewService from '../services/review.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

export const listReviews = asyncHandler(async (req, res) => {
  // :identifier may be a slug or an ObjectId — resolve to the product first.
  const product = await productService.getProduct(req.validated.params.identifier);
  const { reviews, pagination } = await reviewService.listReviewsForProduct(
    product._id,
    req.validated.query,
  );
  return sendSuccess(res, 200, 'Reviews fetched successfully', { reviews, pagination });
});

export const createReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createReview(req.user._id, req.validated.body);
  return sendSuccess(res, 201, 'Review submitted successfully', { review });
});

export const updateReview = asyncHandler(async (req, res) => {
  const review = await reviewService.updateReview(
    req.user._id,
    req.validated.params.reviewId,
    req.validated.body,
  );
  return sendSuccess(res, 200, 'Review updated successfully', { review });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const isAdmin = ['admin', 'superadmin'].includes(req.user.role);
  await reviewService.deleteReview(req.user._id, req.validated.params.reviewId, { isAdmin });
  return sendSuccess(res, 200, 'Review deleted successfully', {});
});
