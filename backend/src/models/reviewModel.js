import mongoose from 'mongoose';

/**
 * Review Model
 *
 * Reviews are tied to a specific token (tracking link) as proof of visit.
 * Only tokens with status COMPLETED can have a review.
 * One review per token — enforced by unique index on tokenId.
 *
 * Flow:
 *   Token COMPLETED → tracking page shows review form → patient submits →
 *   Review created → clinic's ratingsCache updated via aggregation
 */
const reviewSchema = new mongoose.Schema({
    // Which clinic this review is for
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: [true, 'Clinic ID is required']
    },

    // The completed token that proves this patient visited
    // Unique — enforces one review per visit, no duplicates
    tokenId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Token',
        required: [true, 'Token ID is required']
    },

    // The tracking slug — used to look up if a review exists on the tracking page
    trackingSlug: {
        type: String,
        required: [true, 'Tracking slug is required']
    },

    // Star rating 1–5
    rating: {
        type: Number,
        required: [true, 'Rating is required'],
        min: [1, 'Rating must be at least 1'],
        max: [5, 'Rating cannot exceed 5']
    },

    // Optional written review (max 500 chars)
    reviewText: {
        type: String,
        maxlength: [500, 'Review cannot exceed 500 characters'],
        default: null,
        trim: true
    },

    // Patient name denormalized from token.patientInfo.name
    // Stored here so reviews display correctly regardless of token changes
    patientName: {
        type: String,
        required: [true, 'Patient name is required'],
        trim: true
    }
}, {
    timestamps: true
});

// ─── Indexes ─────────────────────────────────────────────────────────────────

// One review per token — the core anti-abuse constraint
reviewSchema.index({ tokenId: 1 }, { unique: true });

// Fast lookup by trackingSlug — used by tracking page to check canReview / hasReviewed
reviewSchema.index({ trackingSlug: 1 });

// Clinic's reviews sorted newest-first — for paginated display on clinic detail page
reviewSchema.index({ clinicId: 1, createdAt: -1 });

const Review = mongoose.model('Review', reviewSchema);
export default Review;
