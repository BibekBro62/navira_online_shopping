import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Maps known library errors onto AppError so the response contract stays
 * uniform: { success: false, message, errors: [{ field, message }] }.
 * Unexpected errors are logged server-side and masked in production.
 */
function normalizeError(err) {
  if (err instanceof AppError) return err;

  // Zod validation (thrown by validate middleware before controllers run)
  if (err && Array.isArray(err.issues)) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : 'body',
      message: issue.message,
    }));
    return AppError.unprocessable('Validation failed', errors);
  }

  // Mongoose schema validation
  if (err?.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    }));
    return AppError.unprocessable('Validation failed', errors);
  }

  // Malformed ObjectId in a route param/body
  if (err?.name === 'CastError') {
    return AppError.badRequest(`Invalid value for "${err.path}": ${String(err.value)}`);
  }

  // Unique-index violation (email, SKU, slug, transactionUuid, …)
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const field = fields.length > 0 ? fields.join(', ') : 'field';
    const value = err.keyValue ? Object.values(err.keyValue)[0] : undefined;
    return AppError.conflict(
      value !== undefined ? `${field} "${value}" already exists` : `${field} already exists`,
      [{ field, message: 'Duplicate value' }],
    );
  }

  // JWT failures — never disclose which check failed
  if (
    err?.name === 'JsonWebTokenError' ||
    err?.name === 'TokenExpiredError' ||
    err?.name === 'NotBeforeError'
  ) {
    return AppError.unauthorized('Session expired or invalid. Please log in again.');
  }

  // Multer upload errors (media handling lands in Phase 3)
  if (err?.name === 'MulterError') {
    return AppError.badRequest(`File upload error: ${err.message}`);
  }

  // express.json() body-parse failures and oversized payloads
  if (err instanceof SyntaxError && 'body' in err) {
    return AppError.badRequest('Malformed JSON in request body');
  }
  if (err?.type === 'entity.too.large') {
    return AppError.badRequest('Request payload is too large');
  }

  const statusCode =
    Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;
  const message =
    statusCode >= 500 && env.IS_PRODUCTION
      ? 'Internal server error'
      : err?.message || 'Internal server error';
  const wrapped = new AppError(statusCode, message);
  wrapped.isOperational = false;
  return wrapped;
}

export function errorHandler(err, req, res, next) {
  const appError = normalizeError(err);

  if (appError.statusCode >= 500 || !appError.isOperational) {
    console.error(err);
  }

  return res.status(appError.statusCode).json({
    success: false,
    message: appError.message,
    errors: appError.errors || [],
  });
}

export function notFoundHandler(req, res, next) {
  return next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export default errorHandler;
