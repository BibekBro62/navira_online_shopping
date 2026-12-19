import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { NEPAL_MOBILE_REGEX, NEPAL_PROVINCES, ROLE_VALUES } from '../constants/enums.js';

const { Schema } = mongoose;

/**
 * Address-book entry on the user profile.
 * The checkout/order flow copies the chosen address into an Order snapshot
 * (see Order.model.js) so later profile edits never rewrite order history.
 * "Exactly one isDefault" is enforced by the auth/profile service (Phase 2),
 * not by the schema — partial unique indexes over arrays are unreliable.
 */
export const addressSchema = new Schema(
  {
    label: { type: String, trim: true, maxlength: 30, default: 'Home' },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    phone: {
      type: String,
      required: true,
      trim: true,
      match: [NEPAL_MOBILE_REGEX, 'Please provide a valid Nepali mobile number'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email'],
    },
    province: { type: String, required: true, enum: NEPAL_PROVINCES },
    district: { type: String, required: true, trim: true, maxlength: 80 },
    municipality: { type: String, required: true, trim: true, maxlength: 120 },
    landmark: { type: String, trim: true, maxlength: 120, default: '' },
    addressLine: { type: String, required: true, trim: true, maxlength: 200 },
    postalCode: { type: String, trim: true, maxlength: 10, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email'],
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true, // optional field: sparse so multiple users may omit it
      match: [NEPAL_MOBILE_REGEX, 'Please provide a valid Nepali mobile number'],
    },
    /**
     * Bcrypt hash ONLY (select: false). The pre-save hook hashes whenever a
     * new plaintext is assigned; plaintext is never persisted and the field
     * is stripped from all JSON output.
     */
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    role: {
      type: String,
      enum: ROLE_VALUES,
      default: 'customer',
      index: true,
    },
    /** Admins toggle this to block/unblock a customer account (Phase 5). */
    isBlocked: { type: Boolean, default: false, index: true },
    addresses: { type: [addressSchema], default: [] },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Mongoose 9: async hooks resolve via the returned promise (no next callback).
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

/** Compare a plaintext candidate against the stored bcrypt hash. */
userSchema.methods.comparePassword = async function comparePassword(candidate) {
  if (!candidate || !this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

userSchema.index({ role: 1, isBlocked: 1 });

export default mongoose.models.User || mongoose.model('User', userSchema);
