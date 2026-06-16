import mongoose from 'mongoose';
import { getRedisClient } from '../../config/redisConfig.js';
import Token, { TOKEN_STATUS } from '../../models/tokenModel.js';
import User from '../../models/userModel.js';
import Clinic from '../../models/clinicModel.js';

/**
 * Normalizes date to the local start of day string (YYYY-MM-DD)
 */
const getLocalDateString = (date) => {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

/**
 * Rebuilds and caches the active queue state for a doctor on a specific date.
 * Eager updating on events avoids cache stampedes and eliminates MongoDB read queries.
 */
export const updateDoctorQueueCache = async (doctorId, date) => {
    const redis = getRedisClient();
    if (!redis) return; // Redis is offline, fail silently (falls back to MongoDB)

    try {
        const d = new Date(date);
        const tokenDateStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const tokenDateEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
        const dateStr = getLocalDateString(tokenDateStart);

        // 1. Fetch doctor details
        const doctor = await User.findById(doctorId).select('username email clinicId averageConsultationMinutes');
        if (!doctor) return;

        // 2. Fetch clinic details
        const clinic = await Clinic.findById(doctor.clinicId).select('name');
        const clinicName = clinic ? clinic.name : 'Clinic';

        // 3. Fetch all active tokens (WAITING or IN_PROGRESS) for today
        const tokens = await Token.find({
            doctorId: new mongoose.Types.ObjectId(doctorId),
            tokenDate: { $gte: tokenDateStart, $lt: tokenDateEnd },
            status: { $in: [TOKEN_STATUS.WAITING, TOKEN_STATUS.IN_PROGRESS] }
        })
        .populate('patientId', 'username email')
        .sort({ isEmergency: -1, createdAt: 1 });

        // 4. Format active tokens for the cache payload
        const formattedTokens = tokens.map(token => {
            const isWalkIn = !token.patientId;
            return {
                tokenId: token._id.toString(),
                tokenNumber: token.tokenNumber,
                patientId: isWalkIn ? null : token.patientId._id.toString(),
                patientName: isWalkIn ? token.patientInfo?.name : token.patientId?.username,
                patientEmail: isWalkIn ? token.patientInfo?.email : token.patientId?.email,
                patientPhone: isWalkIn ? token.patientInfo?.phone : null,
                isWalkIn: isWalkIn,
                status: token.status,
                isEmergency: token.isEmergency || false,
                trackingSlug: token.trackingSlug,
                trackingLink: token.trackingLink,
                createdAt: token.createdAt,
                actualStartTime: token.actualStartTime,
                tokenDate: token.tokenDate
            };
        });

        const inProgress = formattedTokens.find(t => t.status === TOKEN_STATUS.IN_PROGRESS) || null;
        const waiting = formattedTokens.filter(t => t.status === TOKEN_STATUS.WAITING);

        const activeQueue = {
            clinicId: doctor.clinicId.toString(),
            clinicName,
            doctorId: doctor._id.toString(),
            doctorName: doctor.username,
            doctorEmail: doctor.email || '',
            averageConsultationMinutes: doctor.averageConsultationMinutes || 15,
            inProgress,
            waiting
        };

        // 5. Store active queue in Redis (48 hours TTL to handle multi-day buffer)
        const queueKey = `clinic:${doctor.clinicId}:doctor:${doctor._id}:queue:${dateStr}`;
        await redis.set(queueKey, JSON.stringify(activeQueue), { EX: 172800 });

        // 6. Store lookup maps in Redis for instant O(1) reads
        for (const t of formattedTokens) {
            if (t.trackingSlug) {
                const slugKey = `slug:${t.trackingSlug}`;
                const slugData = {
                    tokenId: t.tokenId,
                    doctorId: t.doctorId,
                    clinicId: t.clinicId,
                    tokenDate: t.tokenDate
                };
                await redis.set(slugKey, JSON.stringify(slugData), { EX: 172800 });
            }

            if (t.patientId) {
                const patientKey = `patient:${t.patientId}:activeToken`;
                const patientData = {
                    tokenId: t.tokenId,
                    doctorId: t.doctorId,
                    clinicId: t.clinicId,
                    tokenDate: t.tokenDate,
                    trackingSlug: t.trackingSlug
                };
                await redis.set(patientKey, JSON.stringify(patientData), { EX: 172800 });
            }
        }
    } catch (error) {
        console.error('[Redis Cache Service] Failed to update doctor queue cache:', error);
    }
};

/**
 * Clears active token lookups when a token transitions to COMPLETED or CANCELLED.
 */
export const clearActiveTokenCache = async (patientId, trackingSlug) => {
    const redis = getRedisClient();
    if (!redis) return;

    try {
        if (patientId) {
            const patientKey = `patient:${patientId.toString()}:activeToken`;
            await redis.del(patientKey);
        }
        if (trackingSlug) {
            const slugKey = `slug:${trackingSlug}`;
            await redis.del(slugKey);
        }
    } catch (error) {
        console.error('[Redis Cache Service] Failed to clear active token cache:', error);
    }
};

/**
 * Serves tracking requests instantly by doing in-memory queue analytics.
 * Returns null on cache misses to trigger transparent MongoDB fallbacks.
 */
export const getTrackingDataBySlug = async (slug) => {
    const redis = getRedisClient();
    if (!redis) return null;

    try {
        const slugDataStr = await redis.get(`slug:${slug}`);
        if (!slugDataStr) return null;

        const { tokenId, doctorId, clinicId, tokenDate } = JSON.parse(slugDataStr);
        const dateStr = getLocalDateString(tokenDate);

        const queueKey = `clinic:${clinicId}:doctor:${doctorId}:queue:${dateStr}`;
        const queueStr = await redis.get(queueKey);
        if (!queueStr) return null;

        const activeQueue = JSON.parse(queueStr);

        // Find token and compute position in the cached list
        let token = null;
        let queuePosition = null;
        let estimatedWaitMinutes = null;
        let waitingAhead = 0;

        if (activeQueue.inProgress && activeQueue.inProgress.tokenId === tokenId) {
            token = activeQueue.inProgress;
            queuePosition = null;
            estimatedWaitMinutes = null;
            waitingAhead = 0;
        } else {
            const index = activeQueue.waiting.findIndex(t => t.tokenId === tokenId);
            if (index !== -1) {
                token = activeQueue.waiting[index];
                queuePosition = index + 1;
                waitingAhead = index;

                const avgMinutes = activeQueue.averageConsultationMinutes || 15;
                if (activeQueue.inProgress && activeQueue.inProgress.actualStartTime) {
                    const elapsedMinutes = (new Date() - new Date(activeQueue.inProgress.actualStartTime)) / 60000;
                    const remainingForCurrent = Math.max(0, avgMinutes - elapsedMinutes);
                    estimatedWaitMinutes = Math.round(remainingForCurrent + (index * avgMinutes));
                } else {
                    estimatedWaitMinutes = Math.round(index * avgMinutes);
                }
            }
        }

        // If not found in active list, it is completed/cancelled -> fallback to MongoDB
        if (!token) return null;

        return {
            success: true,
            message: "Token found",
            data: {
                token: {
                    tokenNumber: token.tokenNumber,
                    status: token.status,
                    patientName: token.patientName || "Patient",
                    isEmergency: token.isEmergency || false,
                    tokenDate: token.tokenDate,
                    createdAt: token.createdAt,
                    actualStartTime: token.actualStartTime,
                    actualEndTime: null,
                },
                queue: {
                    position: queuePosition,
                    waitingAhead: waitingAhead,
                    estimatedWaitMinutes: estimatedWaitMinutes,
                },
                doctor: {
                    name: activeQueue.doctorName || "Doctor",
                },
                clinic: {
                    name: activeQueue.clinicName || "Clinic",
                },
                review: {
                    canReview: false,
                    hasReviewed: false,
                    existingReview: null
                },
            },
        };
    } catch (error) {
        console.error('[Redis Cache Service] getTrackingDataBySlug failed:', error);
        return null;
    }
};

/**
 * Retrieves the patient's active token information and queue position using Redis.
 * Returns null on cache misses to trigger transparent MongoDB fallbacks.
 */
export const getPatientTokenDataFromCache = async (patientId) => {
    const redis = getRedisClient();
    if (!redis) return null;

    try {
        const patientKey = `patient:${patientId.toString()}:activeToken`;
        const patientDataStr = await redis.get(patientKey);
        if (!patientDataStr) return null;

        const { tokenId, doctorId, clinicId, tokenDate } = JSON.parse(patientDataStr);
        const dateStr = getLocalDateString(tokenDate);

        const queueKey = `clinic:${clinicId}:doctor:${doctorId}:queue:${dateStr}`;
        const queueStr = await redis.get(queueKey);
        if (!queueStr) return null;

        const activeQueue = JSON.parse(queueStr);

        let token = null;
        let queuePosition = null;

        if (activeQueue.inProgress && activeQueue.inProgress.tokenId === tokenId) {
            token = activeQueue.inProgress;
            queuePosition = null;
        } else {
            const index = activeQueue.waiting.findIndex(t => t.tokenId === tokenId);
            if (index !== -1) {
                token = activeQueue.waiting[index];
                queuePosition = index + 1;
            }
        }

        if (!token) return null;

        return {
            success: true,
            message: "Patient token retrieved successfully",
            data: {
                token: {
                    tokenId: token.tokenId,
                    tokenNumber: token.tokenNumber,
                    doctorId: activeQueue.doctorId,
                    doctorName: activeQueue.doctorName,
                    doctorEmail: activeQueue.doctorEmail || "",
                    status: token.status,
                    isEmergency: token.isEmergency || false,
                    tokenDate: token.tokenDate,
                    actualStartTime: token.actualStartTime,
                    actualEndTime: null,
                },
                queuePosition: queuePosition,
            },
        };
    } catch (error) {
        console.error('[Redis Cache Service] getPatientTokenDataFromCache failed:', error);
        return null;
    }
};
