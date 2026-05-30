import Clinic from '../models/clinicModel.js';

/**
 * Middleware to check subscription limits before adding team members
 * Usage: checkSubscriptionLimits('doctor') or checkSubscriptionLimits('receptionist')
 */
export const checkSubscriptionLimits = (memberType) => {
    return async (req, res, next) => {
        try {
            const userId = req.user.id;

            // Find clinic where user is owner
            const clinic = await Clinic.findOne({ owner: userId });

            if (!clinic) {
                return res.status(404).json({
                    success: false,
                    message: 'Clinic not found'
                });
            }

            // Check if subscription is active
            if (clinic.subscription.status !== 'ACTIVE') {
                return res.status(403).json({
                    success: false,
                    message: 'Your subscription is not active. Please activate a plan first.'
                });
            }

            // Check subscription expiry
            if (new Date() > new Date(clinic.subscription.expiryDate)) {
                return res.status(403).json({
                    success: false,
                    message: 'Your subscription has expired. Please renew to continue.'
                });
            }

            const limits = clinic.subscription.limits;
            const usage = clinic.usage;

            if (memberType === 'doctor') {
                // -1 means unlimited
                if (limits.maxDoctors !== -1 && usage.doctorsCount >= limits.maxDoctors) {
                    return res.status(403).json({
                        success: false,
                        message: `You have reached the maximum limit of ${limits.maxDoctors} doctor(s) for your plan. Please upgrade to add more.`,
                        currentCount: usage.doctorsCount,
                        limit: limits.maxDoctors
                    });
                }
            }

            if (memberType === 'receptionist') {
                // -1 means unlimited
                if (limits.maxReceptionists !== -1 && usage.receptionistsCount >= limits.maxReceptionists) {
                    return res.status(403).json({
                        success: false,
                        message: `You have reached the maximum limit of ${limits.maxReceptionists} receptionist(s) for your plan. Please upgrade to add more.`,
                        currentCount: usage.receptionistsCount,
                        limit: limits.maxReceptionists
                    });
                }
            }

            // Attach clinic to request for use in controller
            req.clinic = clinic;
            next();
        } catch (error) {
            console.error('Subscription limit check error:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to verify subscription limits'
            });
        }
    };
};

/**
 * Helper to check token limits (for queue operations)
 */
export const checkTokenLimits = async (req, res, next) => {
    try {
        const clinicId = req.user.clinicId;

        if (!clinicId) {
            return res.status(400).json({
                success: false,
                message: 'No clinic associated with this user'
            });
        }

        const clinic = await Clinic.findById(clinicId);

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        // Check if subscription is active
        if (clinic.subscription.status !== 'ACTIVE') {
            return res.status(403).json({
                success: false,
                message: 'Your subscription is not active. Please activate a plan first.'
            });
        }

        // Check subscription expiry
        if (new Date() > new Date(clinic.subscription.expiryDate)) {
            return res.status(403).json({
                success: false,
                message: 'Your subscription has expired. Please renew to continue.'
            });
        }

        const limits = clinic.subscription.limits;
        const usage = clinic.usage;

        // Reset monthly count if new month
        const now = new Date();
        const lastReset = new Date(usage.lastResetDate);
        if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
            clinic.usage.tokensThisMonth = 0;
            clinic.usage.lastResetDate = now;
            await clinic.save();
        }

        // -1 means unlimited
        if (limits.maxTokensPerMonth !== -1 && usage.tokensThisMonth >= limits.maxTokensPerMonth) {
            return res.status(403).json({
                success: false,
                message: `You have reached the maximum limit of ${limits.maxTokensPerMonth} tokens for this month. Please upgrade your plan.`,
                currentCount: usage.tokensThisMonth,
                limit: limits.maxTokensPerMonth
            });
        }

        req.clinic = clinic;
        next();
    } catch (error) {
        console.error('Token limit check error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to verify token limits'
        });
    }
};
