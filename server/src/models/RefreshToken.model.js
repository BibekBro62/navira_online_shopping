import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Server-side record for every issued refresh token (supporting schema for
 * the dual-token auth design in Phase 2).
 *
 * The RAW refresh token is never stored — only its SHA-256 hash — so a
 * database leak does not leak usable sessions. Each login starts a new
 * `family`; every refresh ROTATES the token (old row revoked, new row
 * points back via replacedByToken). Presenting an already-rotated token
 * signals theft and revokes the whole family (token-reuse detection).
 * Rows self-delete via the TTL index on expiresAt.
 */
const refreshTokenSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /** JWT `jti` claim — makes each token individually addressable. */
    jti: { type: String, required: true, unique: true, index: true },
    /** SHA-256 hex digest of the raw refresh token. */
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      match: [/^[a-f0-9]{64}$/, 'tokenHash must be a SHA-256 hex digest'],
    },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByToken: { type: Schema.Types.ObjectId, ref: 'RefreshToken', default: null },
    userAgent: { type: String, trim: true, maxlength: 300, default: '' },
    ipAddress: { type: String, trim: true, maxlength: 45, default: '' },
  },
  { timestamps: true },
);

// TTL: MongoDB deletes the document once expiresAt passes.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshTokenSchema.index({ user: 1, revokedAt: 1 });

export default mongoose.models.RefreshToken ||
  mongoose.model('RefreshToken', refreshTokenSchema);
