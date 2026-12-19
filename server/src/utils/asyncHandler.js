/**
 * Wraps an async route handler/middleware so rejected promises reach the
 * global error handler via next(err) instead of crashing the process.
 * (Express 5 forwards rejections natively, but the explicit wrapper keeps
 * handler signatures uniform and version-proof.)
 */
export const asyncHandler =
  (fn) =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

export default asyncHandler;
