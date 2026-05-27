import Token, { TOKEN_STATUS } from '../../models/tokenModel.js';
import Review from '../../models/reviewModel.js';
import Clinic from '../../models/clinicModel.js';

/**
 * Submit a review via tracking slug (proof of visit).
 *
 * Flow:
 *   1. Find token by trackingSlug
 *   2. Verify token status is COMPLETED
 *   3. Check no existing review for this token (one review per visit)
 *   4. Create review with patientName from token.patientInfo
 *   5. Recalculate clinic's ratingsCache via aggregation
 *
 * POST /api/reviews
 * Body: { trackingSlug, rating, reviewText? }
 * No auth required — the tracking slug IS the proof of visit.
 */
export const submitReview = async (req, res) => {
    try {
        const { trackingSlug, rating, reviewText } = req.body;

        // ── Validation ────────────────────────────────────────────────────
        if (!trackingSlug || !rating) {
            return res.status(400).json({
                success: false,
                message: 'Tracking slug and rating are required'
            });
        }

        if (rating < 1 || rating > 5 || !Number.isInteger(rating)) {
            return res.status(400).json({
                success: false,
                message: 'Rating must be an integer between 1 and 5'
            });
        }

        // ── Find token ────────────────────────────────────────────────────
        const token = await Token.findOne({ trackingSlug });

        if (!token) {
            return res.status(404).json({
                success: false,
                message: 'Invalid tracking link'
            });
        }

        // Only COMPLETED tokens can be reviewed
        if (token.status !== TOKEN_STATUS.COMPLETED) {
            return res.status(400).json({
                success: false,
                message: 'Reviews can only be submitted after your consultation is completed'
            });
        }

        // ── Duplicate check ───────────────────────────────────────────────
        const existingReview = await Review.findOne({ tokenId: token._id });
        if (existingReview) {
            return res.status(409).json({
                success: false,
                message: 'You have already reviewed this visit'
            });
        }

        // ── Create review ─────────────────────────────────────────────────
        const review = new Review({
            clinicId:     token.clinicId,
            tokenId:      token._id,
            trackingSlug: trackingSlug,
            rating:       rating,
            reviewText:   reviewText?.trim() || null,
            patientName:  token.patientInfo?.name || 'Patient'
        });

        await review.save();

        // ── Update clinic ratingsCache ─────────────────────────────────────
        // Aggregate all reviews for this clinic to recalculate
        const [stats] = await Review.aggregate([
            { $match: { clinicId: token.clinicId } },
            {
                $group: {
                    _id: null,
                    averageRating: { $avg: '$rating' },
                    totalReviews:  { $sum: 1 }
                }
            }
        ]);

        if (stats) {
            await Clinic.findByIdAndUpdate(token.clinicId, {
                'ratingsCache.averageRating': Math.round(stats.averageRating * 10) / 10,
                'ratingsCache.totalReviews':  stats.totalReviews
            });
        }

        res.status(201).json({
            success: true,
            message: 'Thank you for your review!',
            data: {
                review: {
                    rating:      review.rating,
                    reviewText:  review.reviewText,
                    patientName: review.patientName,
                    createdAt:   review.createdAt
                }
            }
        });

    } catch (error) {
        console.error('Submit review error:', error);
        res.status(500).json({ success: false, message: 'Failed to submit review' });
    }
};
