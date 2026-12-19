import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const CLOUDINARY_FOLDER = 'online-clothes-shop/products';

export function isCloudinaryConfigured() {
  return (
    env.CLOUDINARY_CLOUD_NAME !== 'change-me' &&
    env.CLOUDINARY_API_KEY !== 'change-me' &&
    env.CLOUDINARY_API_SECRET !== 'change-me'
  );
}

function uploadBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: CLOUDINARY_FOLDER,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

/**
 * Upload in-memory multer files to Cloudinary.
 * Returns image descriptors matching Product.images subdocuments.
 * Callers compensate (deleteImages) if the surrounding DB write then fails.
 */
export async function uploadImages(files = []) {
  if (files.length === 0) return [];
  if (!isCloudinaryConfigured()) {
    throw AppError.internal(
      'Image storage is not configured. Set CLOUDINARY_* values in server/.env.',
    );
  }
  try {
    const results = await Promise.all(files.map((file) => uploadBuffer(file.buffer)));
    return results.map((result, index) => ({
      publicId: result.public_id,
      url: result.secure_url,
      alt: '',
      isPrimary: index === 0,
      position: index,
    }));
  } catch (err) {
    console.error('Cloudinary upload failed:', err?.message || err);
    throw AppError.internal('Failed to upload product images. Please try again.');
  }
}

/** Best-effort removal — never fails the caller (orphans are swept manually). */
export async function deleteImages(publicIds = []) {
  if (publicIds.length === 0 || !isCloudinaryConfigured()) return;
  await Promise.allSettled(
    publicIds.map((publicId) =>
      cloudinary.uploader.destroy(publicId, { resource_type: 'image' }),
    ),
  );
}

// Service object (callers use mediaService.*) so tests can stub uploads
// without real Cloudinary credentials.
export const mediaService = { uploadImages, deleteImages, isCloudinaryConfigured };
export default mediaService;
