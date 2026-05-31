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

/**
 * Clinic Token Records — date-wise, across all doctors (or filtered by one doctor)
 * 
 * WHY this is different from getClinicQueueOverview:
 * - Queue overview is always TODAY and shows summary counts only
 * - Token records lets the owner pick ANY date and see full token details
 *   (patient names, token numbers, cancel reasons, etc.)
 * 
 * Query params:
 *   date     (required) — "YYYY-MM-DD"
 *   doctorId (optional) — filter to one doctor
 */
export const getClinicTokenRecords = async (req, res) => {
    try {
        const clinicId = req.user.clinicId;
        const { date, doctorId } = req.query;

        if (!clinicId) {
            return res.status(400).json({ success: false, message: 'Clinic ID not found in your session' });
        }
        if (!date) {
            return res.status(400).json({ success: false, message: 'date query param is required (YYYY-MM-DD)' });
        }

        // Parse date using local time to match receptionist and queue overview logic
        // This avoids UTC vs local time mismatches that cause tokens to not appear
        let parsedDate;
        const dateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
        const match = String(date).match(dateRegex);
        if (match) {
            const year = parseInt(match[1]);
            const month = parseInt(match[2]) - 1; // 0-indexed
            const day = parseInt(match[3]);
            parsedDate = new Date(year, month, day);
        } else {
            parsedDate = new Date(date);
        }

        const dayStart = new Date(
            parsedDate.getFullYear(),
            parsedDate.getMonth(),
            parsedDate.getDate()
        );
        const dayEnd = new Date(
            parsedDate.getFullYear(),
            parsedDate.getMonth(),
            parsedDate.getDate() + 1
        );

        // Build the MongoDB query
        const query = {
            clinicId: new mongoose.Types.ObjectId(clinicId),
            tokenDate: { $gte: dayStart, $lt: dayEnd },
        };

        // If doctor filter is specified, add it
        if (doctorId) {
            query.doctorId = new mongoose.Types.ObjectId(doctorId);
        }

        const tokens = await Token.find(query)
            .populate('doctorId', 'username specialty')   // get doctor name + specialty
            .populate('patientId', 'username email')      // get registered patient details
            .sort({ sortOrder: 1, isEmergency: -1, tokenNumber: 1 });  // sort by explicit order, emergency first, fallback to token number

        // Group tokens by doctor
        // Result shape: { doctorId: { doctorName, specialty, tokens: [] } }
        const grouped = {};
        tokens.forEach(token => {
            const dId = token.doctorId?._id?.toString();
            const dName = token.doctorId?.username || 'Unknown';
            const dSpecialty = token.doctorId?.specialty || '';

            if (!grouped[dId]) {
                grouped[dId] = { doctorId: dId, doctorName: dName, specialty: dSpecialty, tokens: [] };
            }

            const isWalkIn = !token.patientId;
            const patientName = isWalkIn ? (token.patientInfo?.name || 'Walk-in') : token.patientId.username;
            const patientEmail = isWalkIn ? (token.patientInfo?.email || '') : token.patientId.email;

            grouped[dId].tokens.push({
                id: token._id,
                tokenNumber: token.tokenNumber,
                status: token.status,
                patientName: patientName,
                patientEmail: patientEmail,
                patientPhone: token.patientInfo?.phone || '',
                isEmergency: token.isEmergency || false,
                cancelReason: token.cancelReason || null,
                actualStartTime: token.actualStartTime || null,
                actualEndTime: token.actualEndTime || null,
                createdAt: token.createdAt,
            });
        });

        // Overall summary for the day
        const summary = {
            totalTokens: tokens.length,
            waitingCount: tokens.filter(t => t.status === TOKEN_STATUS.WAITING).length,
            inProgressCount: tokens.filter(t => t.status === TOKEN_STATUS.IN_PROGRESS).length,
            completedCount: tokens.filter(t => t.status === TOKEN_STATUS.COMPLETED).length,
            cancelledCount: tokens.filter(t => t.status === TOKEN_STATUS.CANCELLED).length,
        };

        return res.status(200).json({
            success: true,
            data: {
                date,
                summary,
                doctors: Object.values(grouped),  // array of doctor groups
            },
        });
    } catch (error) {
        console.error('Error fetching clinic token records:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch token records' });
    }
};
