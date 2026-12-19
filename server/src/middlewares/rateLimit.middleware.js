import rateLimit from 'express-rate-limit';

import { env } from '../config/env.js';

const tooManyRequests = (message) => (req, res) => {
  res.status(429).json({ success: false, message, errors: [] });
};

/** Broad limiter for the whole API surface. */
export const generalLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooManyRequests('Too many requests. Please try again later.'),
});

/**
 * Strict limiter for credential endpoints (login/register/change-password).
 * Counts successful requests too, so token-rotation loops also slow down.
 */
export const authLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooManyRequests(
    'Too many authentication attempts. Please try again later.',
  ),
});

export default generalLimiter;
