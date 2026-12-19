import multer from 'multer';

import { AppError } from '../utils/AppError.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB per image

/**
 * Product-image upload: files stay in memory (multer memory storage) and are
 * streamed straight to Cloudinary by media.service — nothing touches disk.
 * MulterErrors are normalised by the global error handler.
 */
export const uploadProductImages = multer({
  storage: multer.memoryStorage(),
  limits: { files: MAX_PRODUCT_IMAGES, fileSize: MAX_IMAGE_BYTES },
  fileFilter(req, file, cb) {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      return cb(null, true);
    }
    return cb(
      AppError.badRequest('Only JPEG, PNG, WebP or AVIF images are allowed'),
    );
  },
}).array('images', MAX_PRODUCT_IMAGES);

export default uploadProductImages;
