// backend/src/controllers/analytics/analyticsController.js

import mongoose from 'mongoose';
import Token, { TOKEN_STATUS } from '../../models/tokenModel.js';
import Review from '../../models/reviewModel.js';
import User from '../../models/userModel.js';
import { ROLES } from '../../utils/roles.js';

/**
 * Get aggregated analytics for the clinic dashboard
 * Query params:
 *  - range: '7days' | '30days' | 'custom' (default: '30days')
 *  - startDate: YYYY-MM-DD (required if range === 'custom')
 *  - endDate: YYYY-MM-DD (required if range === 'custom')
 */
export const getClinicAnalytics = async (req, res) => {
    try {
        const clinicId = req.user.clinicId;
        if (!clinicId) {
            return res.status(400).json({
                success: false,
                message: 'Clinic ID not found in your session.'
            });
        }

        const { range = '30days', startDate: qStart, endDate: qEnd } = req.query;

        let startDate = new Date();
        let endDate = new Date();
        endDate.setHours(23, 59, 59, 999); // end of today

        if (range === '7days') {
            startDate.setDate(startDate.getDate() - 6);
            startDate.setHours(0, 0, 0, 0);
        } else if (range === '30days') {
            startDate.setDate(startDate.getDate() - 29);
            startDate.setHours(0, 0, 0, 0);
        } else if (range === 'custom' && qStart && qEnd) {
            startDate = new Date(qStart);
            startDate.setHours(0, 0, 0, 0);

            // Restrict custom range queries to maximum 60 days ago due to the Token Retention Policy
            const maxHistoryLimit = new Date();
            maxHistoryLimit.setDate(maxHistoryLimit.getDate() - 60);
            maxHistoryLimit.setHours(0, 0, 0, 0);

            if (startDate < maxHistoryLimit) {
                startDate = maxHistoryLimit;
            }

            endDate = new Date(qEnd);
            endDate.setHours(23, 59, 59, 999);
        } else {
            // Default 30 days
            startDate.setDate(startDate.getDate() - 29);
            startDate.setHours(0, 0, 0, 0);
        }

        const clinicObjectId = new mongoose.Types.ObjectId(clinicId);

        // 1. KPI Aggregate: Single pass query for high performance
        const kpiAgg = await Token.aggregate([
            {
                $match: {
                    clinicId: clinicObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: null,
                    totalTokens: { $sum: 1 },
                    completedCount: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, 1, 0] } },
                    cancelledCount: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.CANCELLED] }, 1, 0] } },
                    waitingCount: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.WAITING] }, 1, 0] } },
                    inProgressCount: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.IN_PROGRESS] }, 1, 0] } },
                    emergencyCount: { $sum: { $cond: [{ $eq: ["$isEmergency", true] }, 1, 0] } },
                    onlineBookingCount: { $sum: { $cond: [{ $eq: ["$source", "ONLINE_BOOKING"] }, 1, 0] } },
                    walkInCount: { $sum: { $cond: [{ $eq: ["$source", "WALK_IN"] }, 1, 0] } },
                    totalWaitMs: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }] },
                                { $subtract: ["$actualStartTime", "$createdAt"] },
                                0
                            ]
                        }
                    },
                    completedWithWaitCount: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }] },
                                1,
                                0
                            ]
                        }
                    },
                    totalServiceMs: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }, { $ne: ["$actualEndTime", null] }] },
                                { $subtract: ["$actualEndTime", "$actualStartTime"] },
                                0
                            ]
                        }
                    },
                    completedWithServiceCount: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }, { $ne: ["$actualEndTime", null] }] },
                                1,
                                0
                            ]
                        }
                    }
                }
            }
        ]);

        const summary = kpiAgg[0] || {
            totalTokens: 0,
            completedCount: 0,
            cancelledCount: 0,
            waitingCount: 0,
            inProgressCount: 0,
            emergencyCount: 0,
            onlineBookingCount: 0,
            walkInCount: 0,
            totalWaitMs: 0,
            completedWithWaitCount: 0,
            totalServiceMs: 0,
            completedWithServiceCount: 0
        };

        const avgWaitTime = summary.completedWithWaitCount > 0
            ? Math.round(summary.totalWaitMs / (summary.completedWithWaitCount * 60000))
            : 0;

        const avgServiceTime = summary.completedWithServiceCount > 0
            ? Math.round(summary.totalServiceMs / (summary.completedWithServiceCount * 60000))
            : 0;

        const onlineAdoptionRate = summary.totalTokens > 0
            ? Math.round((summary.onlineBookingCount / summary.totalTokens) * 100)
            : 0;

        const cancelRate = summary.totalTokens > 0
            ? Math.round((summary.cancelledCount / summary.totalTokens) * 100)
            : 0;

        // 2. Daily Trends Aggregate
        const dailyTrendsAgg = await Token.aggregate([
            {
                $match: {
                    clinicId: clinicObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } },
                    total: { $sum: 1 },
                    completed: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, 1, 0] } },
                    cancelled: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.CANCELLED] }, 1, 0] } },
                    totalWaitMs: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }] },
                                { $subtract: ["$actualStartTime", "$createdAt"] },
                                0
                            ]
                        }
                    },
                    completedWithWaitCount: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }] },
                                1,
                                0
                            ]
                        }
                    },
                    totalServiceMs: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }, { $ne: ["$actualEndTime", null] }] },
                                { $subtract: ["$actualEndTime", "$actualStartTime"] },
                                0
                            ]
                        }
                    },
                    completedWithServiceCount: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }, { $ne: ["$actualEndTime", null] }] },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        const dailyTrends = dailyTrendsAgg.map(item => {
            const avgWait = item.completedWithWaitCount > 0
                ? Math.round(item.totalWaitMs / (item.completedWithWaitCount * 60000))
                : 0;
            const avgService = item.completedWithServiceCount > 0
                ? Math.round(item.totalServiceMs / (item.completedWithServiceCount * 60000))
                : 0;
            return {
                date: item._id,
                total: item.total,
                completed: item.completed,
                cancelled: item.cancelled,
                avgWaitTime: avgWait,
                avgServiceTime: avgService
            };
        });

        // 3. Hourly Activity Aggregate (using Asia/Kolkata timezone for correct local representation)
        const hourlyActivityAgg = await Token.aggregate([
            {
                $match: {
                    clinicId: clinicObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: { $hour: { date: "$createdAt", timezone: "Asia/Kolkata" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // Map hours to readable string array (e.g. 09:00, 10:00)
        const hourlyActivity = Array.from({ length: 24 }, (_, hour) => {
            const match = hourlyActivityAgg.find(h => h._id === hour);
            const hourLabel = hour === 0 ? '12 AM' : hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
            return {
                hour: hourLabel,
                hourNum: hour,
                count: match ? match.count : 0
            };
        }).filter(h => h.hourNum >= 8 && h.hourNum <= 20); // filter to business hours 8am to 8pm for nice display

        // 4. Doctor Comparison Aggregate
        const doctorAgg = await Token.aggregate([
            {
                $match: {
                    clinicId: clinicObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: "$doctorId",
                    totalTokens: { $sum: 1 },
                    completedCount: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, 1, 0] } },
                    cancelledCount: { $sum: { $cond: [{ $eq: ["$status", TOKEN_STATUS.CANCELLED] }, 1, 0] } },
                    totalWaitMs: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }] },
                                { $subtract: ["$actualStartTime", "$createdAt"] },
                                0
                            ]
                        }
                    },
                    completedWithWaitCount: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }] },
                                1,
                                0
                            ]
                        }
                    },
                    totalServiceMs: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }, { $ne: ["$actualEndTime", null] }] },
                                { $subtract: ["$actualEndTime", "$actualStartTime"] },
                                0
                            ]
                        }
                    },
                    completedWithServiceCount: {
                        $sum: {
                            $cond: [
                                { $and: [{ $eq: ["$status", TOKEN_STATUS.COMPLETED] }, { $ne: ["$actualStartTime", null] }, { $ne: ["$actualEndTime", null] }] },
                                1,
                                0
                            ]
                        }
                    }
                }
            }
        ]);

        const doctorIds = doctorAgg.map(item => item._id);
        const doctorUsers = await User.find({ _id: { $in: doctorIds } }).select('username specialty');
        const doctorMap = {};
        doctorUsers.forEach(u => {
            doctorMap[u._id.toString()] = { username: u.username, specialty: u.specialty };
        });

        const doctorStats = doctorAgg.map(item => {
            const docInfo = doctorMap[item._id?.toString()] || { username: 'Unknown Doctor', specialty: 'General' };
            const avgWait = item.completedWithWaitCount > 0
                ? Math.round(item.totalWaitMs / (item.completedWithWaitCount * 60000))
                : 0;
            const avgService = item.completedWithServiceCount > 0
                ? Math.round(item.totalServiceMs / (item.completedWithServiceCount * 60000))
                : 0;
            return {
                doctorId: item._id,
                doctorName: docInfo.username,
                specialty: docInfo.specialty,
                totalTokens: item.totalTokens,
                completedCount: item.completedCount,
                cancelledCount: item.cancelledCount,
                avgWaitTime: avgWait,
                avgServiceTime: avgService
            };
        });

        // 5. Patient Reviews Summary & Feed
        const reviewAgg = await Review.aggregate([
            {
                $match: {
                    clinicId: clinicObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: null,
                    averageRating: { $avg: "$rating" },
                    totalReviews: { $sum: 1 },
                    star5: { $sum: { $cond: [{ $eq: ["$rating", 5] }, 1, 0] } },
                    star4: { $sum: { $cond: [{ $eq: ["$rating", 4] }, 1, 0] } },
                    star3: { $sum: { $cond: [{ $eq: ["$rating", 3] }, 1, 0] } },
                    star2: { $sum: { $cond: [{ $eq: ["$rating", 2] }, 1, 0] } },
                    star1: { $sum: { $cond: [{ $eq: ["$rating", 1] }, 1, 0] } }
                }
            }
        ]);

        const reviewSummary = reviewAgg[0] || {
            averageRating: 0,
            totalReviews: 0,
            star5: 0,
            star4: 0,
            star3: 0,
            star2: 0,
            star1: 0
        };

        const ratingBreakdown = [
            { star: 5, count: reviewSummary.star5 },
            { star: 4, count: reviewSummary.star4 },
            { star: 3, count: reviewSummary.star3 },
            { star: 2, count: reviewSummary.star2 },
            { star: 1, count: reviewSummary.star1 }
        ];

        const recentReviews = await Review.find({
            clinicId: clinicObjectId,
            createdAt: { $gte: startDate, $lte: endDate },
            reviewText: { $ne: null, $ne: '' }
        })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('patientName rating reviewText createdAt');

        // Compile response
        return res.status(200).json({
            success: true,
            data: {
                timeRange: {
                    range,
                    startDate: startDate.toISOString().split('T')[0],
                    endDate: endDate.toISOString().split('T')[0]
                },
                kpis: {
                    totalVisits: summary.totalTokens,
                    completedVisits: summary.completedCount,
                    cancelledVisits: summary.cancelledCount,
                    waitingVisits: summary.waitingCount,
                    inProgressVisits: summary.inProgressCount,
                    emergencyVisits: summary.emergencyCount,
                    avgWaitTime,
                    avgServiceTime,
                    onlineAdoptionRate,
                    cancelRate,
                    sourceRatio: [
                        { name: 'Walk-ins', value: summary.walkInCount },
                        { name: 'Online Bookings', value: summary.onlineBookingCount }
                    ]
                },
                dailyTrends,
                hourlyActivity,
                doctorStats,
                reviews: {
                    averageRating: reviewSummary.averageRating ? Number(reviewSummary.averageRating.toFixed(1)) : 0,
                    totalReviews: reviewSummary.totalReviews,
                    ratingBreakdown,
                    recentReviews
                }
            }
        });

    } catch (error) {
        console.error('Error calculating clinic analytics:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve clinic analytics.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};
