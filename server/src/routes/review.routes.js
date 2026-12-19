import { Router } from 'express';

import * as reviewController from '../controllers/review.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createReviewSchema,
  reviewParamsSchema,
  updateReviewSchema,
} from '../validators/review.validator.js';

const router = Router();

// Public listing lives at GET /products/:identifier/reviews (product.routes).
router.post('/', protect, validate({ body: createReviewSchema }), reviewController.createReview);
router.patch(
  '/:reviewId',
  protect,
  validate({ params: reviewParamsSchema, body: updateReviewSchema }),
  reviewController.updateReview,
);
router.delete(
  '/:reviewId',
  protect,
  validate({ params: reviewParamsSchema }),
  reviewController.deleteReview,
);

export default router;
