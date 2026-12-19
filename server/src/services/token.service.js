import crypto from 'node:crypto';

import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import RefreshToken from '../models/RefreshToken.model.js';
import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';

/**
 * Dual-token session management.
 *
 * - Access token: short-lived JWT (default 15m), stateless, verified on
 *   every request by auth.middleware (which reloads the user from MongoDB).
 * - Refresh token: long-lived JWT (default 7d) whose SHA-256 hash is stored
 *   in RefreshToken rows. Every use ROTATES it: the old row is revoked and
 *   linked to its replacement. Presenting an already-rotated token revokes
 *   the whole token family (theft detection). Logout/password-change revoke
 *   rows server-side, so sessions are truly revocable.
 */

export const ACCESS_TOKEN_COOKIE = 'accessToken';
export const REFRESH_TOKEN_COOKIE = 'refreshToken';
export const ACCESS_TOKEN_TYPE = 'access';
export const REFRESH_TOKEN_TYPE = 'refresh';

const DURATION_UNIT_MS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

function parseDurationMs(value, fallbackMs) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value * 1_000; // jsonwebtoken numeric expiresIn is seconds
  }
  const match = /^(\d+)([smhd])$/.exec(String(value).trim());
  if (!match) return fallbackMs;
  return Number(match[1]) * DURATION_UNIT_MS[match[2]];
}

export const ACCESS_TOKEN_MAX_AGE_MS = parseDurationMs(
  env.JWT_ACCESS_EXPIRES_IN,
  15 * 60 * 1000,
);
export const REFRESH_TOKEN_MAX_AGE_MS =
  env.JWT_REFRESH_EXPIRES_IN_DAYS * DURATION_UNIT_MS.d;

export const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, type: ACCESS_TOKEN_TYPE },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: Math.floor(ACCESS_TOKEN_MAX_AGE_MS / 1000),
      jwtid: crypto.randomUUID(),
    },
  );
}

async function createRefreshSession(user, meta, family) {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS);
  const rawToken = jwt.sign(
    { sub: String(user._id), role: user.role, type: REFRESH_TOKEN_TYPE, family },
    env.JWT_REFRESH_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: Math.floor(REFRESH_TOKEN_MAX_AGE_MS / 1000),
      jwtid: jti,
    },
  );
  const doc = await RefreshToken.create({
    user: user._id,
    jti,
    tokenHash: hashToken(rawToken),
    family,
    expiresAt,
    userAgent: meta.userAgent || '',
    ipAddress: meta.ipAddress || '',
  });
  return { rawToken, doc };
}

/** Issue a fresh access+refresh pair (new family = new login session). */
export async function issueTokenPair(user, meta = {}) {
  const family = crypto.randomUUID();
  const { rawToken: refreshToken } = await createRefreshSession(user, meta, family);
  return { accessToken: signAccessToken(user), refreshToken };
}

async function revokeFamily(family) {
  await RefreshToken.updateMany(
    { family, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

/**
 * Exchange a refresh token for a new pair, rotating the old token.
 * Throws 401 for any invalid/expired/revoked/reused token. On detected
 * reuse (rotated token presented again) the entire family is revoked.
 */
export async function rotateRefreshToken(rawRefreshToken, meta = {}) {
  if (!rawRefreshToken) {
    throw AppError.unauthorized('Refresh token is required. Please log in again.');
  }

  let payload;
  try {
    payload = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    });
  } catch {
    throw AppError.unauthorized('Session expired. Please log in again.');
  }
  if (payload.type !== REFRESH_TOKEN_TYPE || !payload.jti) {
    throw AppError.unauthorized('Session expired. Please log in again.');
  }

  const doc = await RefreshToken.findOne({ jti: payload.jti });
  if (!doc || doc.tokenHash !== hashToken(rawRefreshToken)) {
    throw AppError.unauthorized('Session expired. Please log in again.');
  }

  if (doc.revokedAt) {
    // A revoked/rotated token was presented again → treat as theft.
    await revokeFamily(doc.family);
    throw AppError.unauthorized('Session revoked. Please log in again.');
  }

  const user = await User.findById(doc.user).select('-password -__v').lean();
  if (!user || user.isBlocked) {
    await RefreshToken.updateOne({ _id: doc._id }, { $set: { revokedAt: new Date() } });
    throw AppError.unauthorized('Session expired. Please log in again.');
  }

  // Atomically claim the rotation so concurrent reuse cannot mint two pairs.
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: doc._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!claimed) {
    await revokeFamily(doc.family);
    throw AppError.unauthorized('Session revoked. Please log in again.');
  }

  const { rawToken: newRefreshToken, doc: newDoc } = await createRefreshSession(
    user,
    meta,
    doc.family,
  );
  claimed.replacedByToken = newDoc._id;
  await claimed.save();

  return { user, accessToken: signAccessToken(user), refreshToken: newRefreshToken };
}

/** Revoke the session behind a raw refresh token (logout). Idempotent. */
export async function revokeRefreshToken(rawRefreshToken) {
  if (!rawRefreshToken) return;
  try {
    const payload = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
      ignoreExpiration: true,
    });
    if (payload.jti) {
      await RefreshToken.updateOne(
        { jti: payload.jti, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
  } catch {
    // Invalid token on logout: nothing to revoke, cookies are cleared anyway.
  }
}

/** Revoke every session for a user (password change, admin block — Phase 5). */
export async function revokeAllUserSessions(userId) {
  const result = await RefreshToken.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  return result.modifiedCount ?? 0;
}

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    // Secure in production always; in development honour COOKIE_SECURE so
    // plain-HTTP localhost still works unless explicitly enabled.
    secure: env.COOKIE_SECURE === 'true' || env.IS_PRODUCTION,
    sameSite: 'strict',
    path: '/',
    maxAge,
  };
}

export function setAuthCookies(res, { accessToken, refreshToken }) {
  if (accessToken) {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, cookieOptions(ACCESS_TOKEN_MAX_AGE_MS));
  }
  if (refreshToken) {
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, cookieOptions(REFRESH_TOKEN_MAX_AGE_MS));
  }
}

export function clearAuthCookies(res) {
  const expired = { ...cookieOptions(0), expires: new Date(0) };
  res.cookie(ACCESS_TOKEN_COOKIE, '', expired);
  res.cookie(REFRESH_TOKEN_COOKIE, '', expired);
}

export default {
  signAccessToken,
  issueTokenPair,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllUserSessions,
  setAuthCookies,
  clearAuthCookies,
  hashToken,
};
