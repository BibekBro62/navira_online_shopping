import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import User from '../models/User.model.js';
import { ACCESS_TOKEN_COOKIE, ACCESS_TOKEN_TYPE } from '../services/token.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function extractAccessToken(req) {
  const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE];
  if (cookieToken) return cookieToken;
  const header = req.get('authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice('Bearer '.length).trim();
  return null;
}

function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    if (payload.type !== ACCESS_TOKEN_TYPE || !payload.sub) {
      throw AppError.unauthorized('Session expired or invalid. Please log in again.');
    }
    return payload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw AppError.unauthorized('Session expired or invalid. Please log in again.');
  }
}

/**
 * Requires a valid access token. The user is reloaded from MongoDB on every
 * request (not trusted from the token), so blocking an account or changing
 * its role takes effect immediately, even with an unexpired token.
 * Sets req.user (lean plain object, password excluded).
 */
export const protect = asyncHandler(async (req, res, next) => {
  const token = extractAccessToken(req);
  if (!token) {
    throw AppError.unauthorized('Authentication required. Please log in.');
  }

  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub).select('-password -__v').lean();

  if (!user) {
    throw AppError.unauthorized('Session expired or invalid. Please log in again.');
  }
  if (user.isBlocked) {
    throw AppError.forbidden('Your account has been blocked. Please contact support.');
  }

  req.user = user;
  return next();
});

/**
 * Attaches req.user when a valid token is present, otherwise continues
 * anonymously (used for storefront personalization that must never 401).
 */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractAccessToken(req);
  if (!token) return next();

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('-password -__v').lean();
    if (user && !user.isBlocked) req.user = user;
  } catch {
    // Invalid/expired token on a public route = anonymous request, not an error.
  }
  return next();
});

export default protect;
