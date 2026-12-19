import crypto from 'node:crypto';

import bcrypt from 'bcryptjs';

import User from '../models/User.model.js';
import { AppError } from '../utils/AppError.js';
import { issueTokenPair, revokeAllUserSessions } from './token.service.js';

/**
 * Authentication & profile business logic. Controllers stay thin: they pass
 * Zod-validated input + request metadata here, and receive { user, tokens }.
 * The password path is `select: false` on the schema, so every query that
 * needs it (login, change-password) opts in explicitly with '+password';
 * sanitizeUser() is the belt-and-braces guarantee plaintext/hash never leaks.
 */

// Compared against when the email does not exist, so login timing does not
// reveal whether an account exists.
const DUMMY_HASH_PROMISE = bcrypt.hash(`dummy:${crypto.randomUUID()}`, 12);

export function sanitizeUser(user) {
  if (!user) return null;
  const plain = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete plain.password;
  delete plain.__v;
  return plain;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

async function loadUserForUpdate(userId) {
  // '+password' is required: saving a document fetched without the password
  // path would fail the schema's required validator. The value is untouched,
  // so the pre-save hook (isModified check) will not re-hash it.
  const user = await User.findById(userId).select('+password');
  if (!user) throw AppError.notFound('User not found');
  return user;
}

/** Keep the "exactly one default address" invariant after any mutation. */
function ensureDefaultInvariant(user) {
  if (user.addresses.length === 0) return;
  if (!user.addresses.some((address) => address.isDefault)) {
    user.addresses[0].isDefault = true;
  }
}

function unsetOtherDefaults(user, exceptAddressId) {
  for (const address of user.addresses) {
    if (!address._id.equals(exceptAddressId)) address.isDefault = false;
  }
}

export async function register({ name, email, phone, password }, meta = {}) {
  const normalizedEmail = normalizeEmail(email);

  const conflictQuery = [{ email: normalizedEmail }];
  if (phone) conflictQuery.push({ phone });
  const existing = await User.findOne({ $or: conflictQuery }).lean();
  if (existing) {
    if (existing.email === normalizedEmail) {
      throw AppError.conflict('An account with this email already exists', [
        { field: 'email', message: 'Email is already registered' },
      ]);
    }
    throw AppError.conflict('An account with this phone number already exists', [
      { field: 'phone', message: 'Phone number is already registered' },
    ]);
  }

  let user;
  try {
    user = await User.create({
      name,
      email: normalizedEmail,
      phone: phone || undefined,
      password,
      role: 'customer', // role is never client-settable (validator strips it too)
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw AppError.conflict('An account with this email or phone already exists');
    }
    throw err;
  }

  const tokens = await issueTokenPair(user, meta);
  return { user: sanitizeUser(user), ...tokens };
}

export async function login({ email, password }, meta = {}) {
  const user = await User.findOne({ email: normalizeEmail(email) }).select('+password');

  if (!user) {
    await bcrypt.compare(password, await DUMMY_HASH_PROMISE).catch(() => false);
    throw AppError.unauthorized('Invalid email or password');
  }

  const passwordMatches = await user.comparePassword(password);
  if (!passwordMatches) {
    throw AppError.unauthorized('Invalid email or password');
  }

  if (user.isBlocked) {
    throw AppError.forbidden('This account has been blocked. Please contact support.');
  }

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  const tokens = await issueTokenPair(user, meta);
  return { user: sanitizeUser(user), ...tokens };
}

export async function getProfile(userId) {
  const user = await User.findById(userId).select('-password -__v').lean();
  if (!user) throw AppError.notFound('User not found');
  return user;
}

export async function updateProfile(userId, { name, phone }) {
  const update = {};
  if (name !== undefined) update.name = name;
  if (phone !== undefined) update.phone = phone || undefined;

  if (update.phone) {
    const taken = await User.findOne({ phone: update.phone, _id: { $ne: userId } }).lean();
    if (taken) {
      throw AppError.conflict('An account with this phone number already exists', [
        { field: 'phone', message: 'Phone number is already registered' },
      ]);
    }
  }

  const user = await User.findByIdAndUpdate(userId, { $set: update }, {
    returnDocument: 'after',
    runValidators: true,
  })
    .select('-password -__v')
    .lean();
  if (!user) throw AppError.notFound('User not found');
  return user;
}

export async function changePassword(userId, { currentPassword, newPassword }, meta = {}) {
  const user = await loadUserForUpdate(userId);

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw AppError.unauthorized('Current password is incorrect');
  }
  if (await user.comparePassword(newPassword)) {
    throw AppError.badRequest('New password must be different from the current password', [
      { field: 'newPassword', message: 'Must differ from current password' },
    ]);
  }

  user.password = newPassword; // pre-save hook hashes it
  await user.save();

  // Changing the password kills every other session, then reissues this one.
  await revokeAllUserSessions(userId);
  const tokens = await issueTokenPair(user, meta);
  return { user: sanitizeUser(user), ...tokens };
}

// --- Address book (exactly-one-default invariant maintained here) -----------

export async function addAddress(userId, addressData) {
  const user = await loadUserForUpdate(userId);
  const data = { ...addressData };
  if (user.addresses.length === 0) data.isDefault = true;
  if (data.isDefault) {
    for (const address of user.addresses) address.isDefault = false;
  }
  user.addresses.push(data);
  await user.save();
  return sanitizeUser(user);
}

export async function updateAddress(userId, addressId, addressData) {
  const user = await loadUserForUpdate(userId);
  const address = user.addresses.id(addressId);
  if (!address) throw AppError.notFound('Address not found');

  if (addressData.isDefault === true) unsetOtherDefaults(user, address._id);
  Object.assign(address, addressData);
  ensureDefaultInvariant(user);
  await user.save();
  return sanitizeUser(user);
}

export async function deleteAddress(userId, addressId) {
  const user = await loadUserForUpdate(userId);
  const address = user.addresses.id(addressId);
  if (!address) throw AppError.notFound('Address not found');

  user.addresses.pull(addressId);
  ensureDefaultInvariant(user);
  await user.save();
  return sanitizeUser(user);
}

export async function setDefaultAddress(userId, addressId) {
  const user = await loadUserForUpdate(userId);
  const address = user.addresses.id(addressId);
  if (!address) throw AppError.notFound('Address not found');

  unsetOtherDefaults(user, address._id);
  address.isDefault = true;
  await user.save();
  return sanitizeUser(user);
}
