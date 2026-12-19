import mongoose from 'mongoose';

const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /**
     * The delivered order that proves this purchase. Required so the Phase 3
     * review service can set isVerifiedPurchase server-side — clients can
     * never self-certify.
     */
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    rating: {
      type: Number,
      required: true,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number' },
    },
    title: { type: String, trim: true, maxlength: 120, default: '' },
    comment: { type: String, required: true, trim: true, minlength: 3, maxlength: 2000 },
    isVerifiedPurchase: { type: Boolean, default: false },
    /** Admins can hide abusive reviews without deleting the audit trail. */
    isVisible: { type: Boolean, default: true, index: true },
    helpfulCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

// One review per customer per product (re-reviewing = edit, handled in Phase 3).
reviewSchema.index({ product: 1, user: 1 }, { unique: true });
reviewSchema.index({ product: 1, isVisible: 1, createdAt: -1 });
reviewSchema.index({ product: 1, rating: -1, createdAt: -1 });

export default mongoose.models.Review || mongoose.model('Review', reviewSchema);
