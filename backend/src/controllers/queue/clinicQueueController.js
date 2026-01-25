import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import { ROLES } from "../../utils/roles.js";

/**
 * Clinic Owner Queue Overview:
 * Get aggregate stats for all doctors in the clinic
 * Read-only - no mutations
 */
export const getClinicQueueOverview = async (req, res) => {
    try {
        const clinicId = req.user.clinicId;

        if (!clinicId) {
            return res.status(400).json({
                success: false,
                message: "Clinic ID not found in your session",
            });
        }

        // Get today's date range
        const today = new Date();
        const tokenDateStart = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate()
        );
        const tokenDateEnd = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate() + 1
        );

        // Get all tokens for this clinic today
        const tokens = await Token.find({
            clinicId: new mongoose.Types.ObjectId(clinicId),
            tokenDate: {
                $gte: tokenDateStart,
                $lt: tokenDateEnd,
            },
        }).populate("doctorId", "username email");

        // Aggregate stats
        const summary = {
            totalTokens: tokens.length,
            waitingCount: tokens.filter(t => t.status === TOKEN_STATUS.WAITING).length,
            inProgressCount: tokens.filter(t => t.status === TOKEN_STATUS.IN_PROGRESS).length,
            completedCount: tokens.filter(t => t.status === TOKEN_STATUS.COMPLETED).length,
            cancelledCount: tokens.filter(t => t.status === TOKEN_STATUS.CANCELLED).length,
        };

        // Get per-doctor breakdown
        const doctorStats = {};
        tokens.forEach(token => {
            const doctorId = token.doctorId?._id?.toString();
            const doctorName = token.doctorId?.username || 'Unknown';

            if (!doctorStats[doctorId]) {
                doctorStats[doctorId] = {
                    doctorId,
                    doctorName,
                    waiting: 0,
                    inProgress: 0,
                    completed: 0,
                    cancelled: 0,
                    total: 0
                };
            }

            doctorStats[doctorId].total++;
            if (token.status === TOKEN_STATUS.WAITING) doctorStats[doctorId].waiting++;
            if (token.status === TOKEN_STATUS.IN_PROGRESS) doctorStats[doctorId].inProgress++;
            if (token.status === TOKEN_STATUS.COMPLETED) doctorStats[doctorId].completed++;
            if (token.status === TOKEN_STATUS.CANCELLED) doctorStats[doctorId].cancelled++;
        });

        // Get list of all doctors in clinic
        const doctors = await User.find({
            clinicId: new mongoose.Types.ObjectId(clinicId),
            role: ROLES.DOCTOR,
            status: 'ACTIVE'
        }).select('username email');

        return res.status(200).json({
            success: true,
            message: "Clinic queue overview retrieved",
            data: {
                date: tokenDateStart.toISOString().split('T')[0],
                summary,
                doctorBreakdown: Object.values(doctorStats),
                totalDoctors: doctors.length,
                activeDoctors: Object.keys(doctorStats).length
            },
        });
    } catch (error) {
        console.error("Error fetching clinic queue overview:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while fetching queue overview",
            error: process.env.NODE_ENV === "development" ? error.message : undefined,
        });
    }
};
