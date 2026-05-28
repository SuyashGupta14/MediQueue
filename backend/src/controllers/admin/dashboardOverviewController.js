import Clinic, { SUBSCRIPTION_STATUS, SUBSCRIPTION_TIERS } from '../../models/clinicModel.js';

/**
 * Admin Dashboard Overview
 * Includes:
 * - Total clinics
 * - Active clinics by subscription tier
 * - All registered clinics timeline
 * - Clinics list for dashboard tables/cards
 */
export const getDashboardOverview = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const skip = (page - 1) * limit;

        const [
            totalClinics,
            activeClinicsByTierAgg,
            registeredClinicsTimeline,
            clinics,
            totalClinicsForList
        ] = await Promise.all([
            Clinic.countDocuments({}),
            Clinic.aggregate([
                {
                    $match: {
                        isActive: true,
                        'subscription.status': SUBSCRIPTION_STATUS.ACTIVE
                    }
                },
                {
                    $group: {
                        _id: '$subscription.tier',
                        count: { $sum: 1 }
                    }
                }
            ]),
            Clinic.aggregate([
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: '%Y-%m-%d',
                                date: '$createdAt'
                            }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } }
            ]),
            Clinic.find({})
                .populate('owner', 'username email phone')
                .select('name slug contact address subscription usage isActive isVerified createdAt updatedAt owner')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Clinic.countDocuments({})
        ]);

        const activeClinicsByTier = {
            FREE_TRIAL: 0,
            BASIC: 0,
            PRO: 0,
        };

        activeClinicsByTierAgg.forEach((row) => {
            if (Object.values(SUBSCRIPTION_TIERS).includes(row._id)) {
                activeClinicsByTier[row._id] = row.count;
            }
        });

        let runningTotal = 0;
        const timeline = registeredClinicsTimeline.map((entry) => {
            runningTotal += entry.count;
            return {
                date: entry._id,
                registeredCount: entry.count,
                cumulativeCount: runningTotal
            };
        });

        const now = new Date();
        const updatedClinics = clinics.map((c) => {
            if (c.usage && c.usage.lastResetDate) {
                const lastReset = new Date(c.usage.lastResetDate);
                if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
                    return {
                        ...c,
                        usage: {
                            ...c.usage,
                            tokensThisMonth: 0
                        }
                    };
                }
            }
            return c;
        });

        res.status(200).json({
            success: true,
            message: 'Admin dashboard overview fetched successfully',
            data: {
                summary: {
                    totalClinics,
                    activeClinicsBySubscriptionTier: activeClinicsByTier
                },
                registeredClinicsTimeline: timeline,
                clinicsList: {
                    page,
                    limit,
                    total: totalClinicsForList,
                    totalPages: Math.ceil(totalClinicsForList / limit),
                    items: updatedClinics
                }
            }
        });
    } catch (error) {
        console.error('Admin dashboard overview error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch admin dashboard overview'
        });
    }
};
