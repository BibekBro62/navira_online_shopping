import * as authService from '../services/auth.service.js';
import {
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  revokeRefreshToken,
  rotateRefreshToken,
  setAuthCookies,
} from '../services/token.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

const requestMeta = (req) => ({
  userAgent: (req.get('user-agent') || '').slice(0, 300),
  ipAddress: (req.ip || '').slice(0, 45),
});

function requireRefreshCookie(req) {
  const raw = req.cookies?.[REFRESH_TOKEN_COOKIE];
  if (!raw) {
    throw AppError.unauthorized('Refresh token is required. Please log in again.');
  }
  return raw;
}

export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(
    req.validated.body,
    requestMeta(req),
  );
  setAuthCookies(res, { accessToken, refreshToken });
  return sendSuccess(res, 201, 'Account created successfully', { user });
});

export const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login(
    req.validated.body,
    requestMeta(req),
  );
  setAuthCookies(res, { accessToken, refreshToken });
  return sendSuccess(res, 200, 'Logged in successfully', { user });
});

/** Idempotent: revokes the refresh session if present and always clears cookies. */
export const logout = asyncHandler(async (req, res) => {
  const raw = req.cookies?.[REFRESH_TOKEN_COOKIE];
  if (raw) await revokeRefreshToken(raw);
  clearAuthCookies(res);
  return sendSuccess(res, 200, 'Logged out successfully', {});
});

/** Silent-refresh endpoint hit by the client Axios interceptor on a 401. */
export const refresh = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await rotateRefreshToken(
    requireRefreshCookie(req),
    requestMeta(req),
  );
  setAuthCookies(res, { accessToken, refreshToken });
  return sendSuccess(res, 200, 'Session refreshed successfully', { user });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user._id);
  return sendSuccess(res, 200, 'Profile fetched successfully', { user });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user._id, req.validated.body);
  return sendSuccess(res, 200, 'Profile updated successfully', { user });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.changePassword(
    req.user._id,
    req.validated.body,
    requestMeta(req),
  );
  setAuthCookies(res, { accessToken, refreshToken });
  return sendSuccess(res, 200, 'Password changed successfully', { user });
});

// --- Address book -----------------------------------------------------------

export const getAddresses = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user._id);
  return sendSuccess(res, 200, 'Addresses fetched successfully', {
    addresses: user.addresses || [],
  });
});

export const addAddress = asyncHandler(async (req, res) => {
  const user = await authService.addAddress(req.user._id, req.validated.body);
  return sendSuccess(res, 201, 'Address added successfully', { addresses: user.addresses });
});

export const updateAddress = asyncHandler(async (req, res) => {
  const user = await authService.updateAddress(
    req.user._id,
    req.validated.params.addressId,
    req.validated.body,
  );
  return sendSuccess(res, 200, 'Address updated successfully', { addresses: user.addresses });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const user = await authService.deleteAddress(
    req.user._id,
    req.validated.params.addressId,
  );
  return sendSuccess(res, 200, 'Address deleted successfully', { addresses: user.addresses });
});

export const setDefaultAddress = asyncHandler(async (req, res) => {
  const user = await authService.setDefaultAddress(
    req.user._id,
    req.validated.params.addressId,
  );
  return sendSuccess(res, 200, 'Default address updated successfully', {
    addresses: user.addresses,
  });
});
