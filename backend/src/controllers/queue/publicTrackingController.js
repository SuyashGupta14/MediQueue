import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import Clinic from "../../models/clinicModel.js";
import Review from "../../models/reviewModel.js";
import { broadcastTrackingUpdate } from "../../services/socket/socketService.js";
import { getTrackingDataBySlug } from "../../services/cache/queueCacheService.js";

/**
 * Public Token Tracking (No Auth Required):
 * 1. Find token by tracking slug
 * 2. Calculate queue position
 * 3. Return token status, position, and estimated wait time
 */
export const trackToken = async (req, res) => {
    try {
        const { slug } = req.params;

        // Validation: Check if slug is provided
        if (!slug || slug.length < 10) {
            return res.status(400).json({
                success: false,
                message: "Invalid tracking link",
            });
        }

        // Try to serve from Redis cache first
        try {
            const cachedData = await getTrackingDataBySlug(slug);
            if (cachedData) {
                // Socket.io broadcast should never fail the request
                try {
                    broadcastTrackingUpdate(slug, cachedData.data);
                } catch (socketError) {
                    console.error('Socket tracking broadcast error:', socketError);
                }
                return res.status(200).json(cachedData);
            }
        } catch (cacheError) {
            console.error('Redis read error in trackToken, falling back to MongoDB:', cacheError);
        }

        // Find token by tracking slug
        const token = await Token.findOne({ trackingSlug: slug })
            .populate("doctorId", "username email")
            .populate("clinicId", "name");

        if (!token) {
            return res.status(404).json({
                success: false,
                message: "Token not found. This tracking link may be invalid or expired.",
            });
        }

        // Calculate queue position if WAITING
        let queuePosition = null;
        let estimatedWaitMinutes = null;

        if (token.status === TOKEN_STATUS.WAITING) {
            const isEmergency = token.isEmergency === true;
            // Count all WAITING tokens in front of this one (by emergency status and creation date)
            const positionCount = await Token.countDocuments({
                doctorId: token.doctorId._id,
                tokenDate: token.tokenDate,
                status: TOKEN_STATUS.WAITING,
                $or: isEmergency
                  ? [{ isEmergency: true, createdAt: { $lt: token.createdAt } }]
                  : [
                      { isEmergency: true },
                      { isEmergency: { $ne: true }, createdAt: { $lt: token.createdAt } }
                    ]
            });

            queuePosition = positionCount + 1;

            // Estimate wait time (position * average consultation time)
            const doctor = await User.findById(token.doctorId._id);
            const avgMinutes = doctor?.averageConsultationMinutes || 15;

            // If there's an IN_PROGRESS token, subtract partial time
            const inProgressToken = await Token.findOne({
                doctorId: token.doctorId._id,
                tokenDate: token.tokenDate,
                status: TOKEN_STATUS.IN_PROGRESS,
            });

            if (inProgressToken && inProgressToken.actualStartTime) {
                const elapsedMinutes = (new Date() - new Date(inProgressToken.actualStartTime)) / 60000;
                const remainingForCurrent = Math.max(0, avgMinutes - elapsedMinutes);
                estimatedWaitMinutes = Math.round(remainingForCurrent + (positionCount * avgMinutes));
            } else {
                estimatedWaitMinutes = Math.round(positionCount * avgMinutes);
            }
        }

        // Count total waiting ahead
        const waitingAhead = queuePosition ? queuePosition - 1 : 0;

        // Phase 2D: Check if a review exists for this token
        const existingReview = await Review.findOne({ tokenId: token._id })
            .select('rating reviewText createdAt');

        const responseData = {
            success: true,
            message: "Token found",
            data: {
                token: {
                    tokenNumber: token.tokenNumber,
                    status: token.status,
                    patientName: token.patientInfo?.name || "Patient",
                    isEmergency: token.isEmergency || false,
                    tokenDate: token.tokenDate,
                    createdAt: token.createdAt,
                    actualStartTime: token.actualStartTime,
                    actualEndTime: token.actualEndTime,
                },
                queue: {
                    position: queuePosition,
                    waitingAhead: waitingAhead,
                    estimatedWaitMinutes: estimatedWaitMinutes,
                },
                doctor: {
                    name: token.doctorId?.username || "Doctor",
                },
                clinic: {
                    name: token.clinicId?.name || "Clinic",
                },
                // Phase 2D: Review status for the tracking page
                review: {
                    canReview: token.status === TOKEN_STATUS.COMPLETED && !existingReview,
                    hasReviewed: !!existingReview,
                    existingReview: existingReview ? {
                        rating:     existingReview.rating,
                        reviewText: existingReview.reviewText,
                        createdAt:  existingReview.createdAt
                    } : null
                },
            },
        };

        // Socket.io broadcast should never fail the request
        try {
            broadcastTrackingUpdate(slug, responseData.data);
        } catch (socketError) {
            console.error('Socket tracking broadcast error:', socketError);
        }

        // Format response
        return res.status(200).json(responseData);
    } catch (error) {
        console.error("Error tracking token:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while tracking your token",
            error: process.env.NODE_ENV === "development" ? error.message : undefined,
        });
    }
};
