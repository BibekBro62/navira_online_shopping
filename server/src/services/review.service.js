import Order from '../models/Order.model.js';
import Product from '../models/Product.model.js';
import Review from '../models/Review.model.js';
import { AppError } from '../utils/AppError.js';
import { paginationMeta, parsePagination } from '../utils/pagination.js';

/**
 * Verified-purchase reviews. A review can only be created against a real
 * DELIVERED order containing the product, and `isVerifiedPurchase` is set
 * here server-side — clients can never self-certify. Product rating
 * aggregates are recomputed from visible reviews after every mutation.
 */

async function recomputeProductRating(productId) {
  const [aggregate] = await Review.aggregate([
    { $match: { product: productId, isVisible: true } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.findByIdAndUpdate(productId, {
    $set: {
      ratingsAverage: aggregate ? Math.round(aggregate.average * 10) / 10 : 0,
      ratingsCount: aggregate ? aggregate.count : 0,
    },
  });
}

export async function createReview(userId, { productId, rating, title, comment }) {
  const product = await Product.findById(productId).lean();
  if (!product || !product.isActive) {
    throw AppError.notFound('Product not found');
  }

  const order = await Order.findOne({
    user: userId,
    status: 'DELIVERED',
    'items.product': productId,
  })
    .sort({ createdAt: -1 })
    .lean();
  if (!order) {
    throw AppError.badRequest(
      'You can only review products from a delivered order',
    );
  }

  let review;
  try {
    review = await Review.create({
      product: productId,
      user: userId,
      order: order._id,
      rating,
      title: title || '',
      comment,
      isVerifiedPurchase: true,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw AppError.conflict(
        'You have already reviewed this product. Edit your existing review instead.',
      );
    }
    throw err;
  }

  await recomputeProductRating(product._id);
  return review.toObject();
}

export async function listReviewsForProduct(productId, query) {
  const product = await Product.exists({ _id: productId, isActive: true });
  if (!product) throw AppError.notFound('Product not found');

  const { page, limit, skip } = parsePagination(query);
  const filter = { product: productId, isVisible: true };
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name')
      .lean(),
    Review.countDocuments(filter),
  ]);
  return { reviews, pagination: paginationMeta(total, page, limit) };
}

export async function updateReview(userId, reviewId, data) {
  const review = await Review.findOne({ _id: reviewId, user: userId });
  if (!review) throw AppError.notFound('Review not found');

  for (const field of ['rating', 'title', 'comment']) {
    if (data[field] !== undefined) review[field] = data[field];
  }
  await review.save();
  await recomputeProductRating(review.product);
  return review.toObject();
}

export async function deleteReview(actorId, reviewId, { isAdmin = false } = {}) {
  const filter = isAdmin ? { _id: reviewId } : { _id: reviewId, user: actorId };
  const deleted = await Review.findOneAndDelete(filter).lean();
  if (!deleted) throw AppError.notFound('Review not found');
  await recomputeProductRating(deleted.product);
  return deleted;
}

/** Admin moderation: list every review (incl. hidden) with author/product. */
export async function listReviewsAdmin(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.isVisible !== undefined) filter.isVisible = query.isVisible;
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name email')
      .populate('product', 'name slug')
      .lean(),
    Review.countDocuments(filter),
  ]);
  return { reviews, pagination: paginationMeta(total, page, limit) };
}

export async function setReviewVisibility(reviewId, isVisible) {
  const review = await Review.findById(reviewId);
  if (!review) throw AppError.notFound('Review not found');
  review.isVisible = isVisible;
  await review.save();
  await recomputeProductRating(review.product);
  return review.toObject();
}

export const reviewService = {
  createReview,
  listReviewsForProduct,
  updateReview,
  deleteReview,
  recomputeProductRating,
  listReviewsAdmin,
  setReviewVisibility,
};
export default reviewService;
