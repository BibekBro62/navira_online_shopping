import { Router } from 'express';

import * as productController from '../controllers/product.controller.js';
import * as reviewController from '../controllers/review.controller.js';
import { ROLES } from '../constants/enums.js';
import { protect } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/rbac.middleware.js';
import { uploadProductImages } from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  adminProductListQuerySchema,
  createProductMultipartSchema,
  productIdParamsSchema,
  productIdentifierParamsSchema,
  productListQuerySchema,
  updateProductMultipartSchema,
} from '../validators/product.validator.js';
import { reviewListQuerySchema } from '../validators/review.validator.js';

const router = Router();
const adminOnly = authorize(ROLES.ADMIN, ROLES.SUPERADMIN);

// Registered before '/:identifier' so "admin" is never captured as a slug.
router.get(
  '/admin',
  protect,
  adminOnly,
  validate({ query: adminProductListQuerySchema }),
  productController.adminListProducts,
);

router.get(
  '/admin/:productId',
  protect,
  adminOnly,
  validate({ params: productIdParamsSchema }),
  productController.adminGetProduct,
);

router.get('/', validate({ query: productListQuerySchema }), productController.listProducts);

router.post(
  '/',
  protect,
  adminOnly,
  uploadProductImages,
  validate({ body: createProductMultipartSchema }),
  productController.createProduct,
);

router.get(
  '/:identifier',
  validate({ params: productIdentifierParamsSchema }),
  productController.getProduct,
);

router.get(
  '/:identifier/reviews',
  validate({ params: productIdentifierParamsSchema, query: reviewListQuerySchema }),
  reviewController.listReviews,
);

router.patch(
  '/:productId',
  protect,
  adminOnly,
  uploadProductImages,
  validate({ params: productIdParamsSchema, body: updateProductMultipartSchema }),
  productController.updateProduct,
);

// Soft-delete (archive): storefront-invisible, history-preserving.
router.delete(
  '/:productId',
  protect,
  adminOnly,
  validate({ params: productIdParamsSchema }),
  productController.archiveProduct,
);

export default router;
