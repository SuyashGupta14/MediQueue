import Token, { TOKEN_STATUS } from '../../models/tokenModel.js';
import mongoose from 'mongoose';

/**
 * Get the next token number for a doctor on a specific date
 * Used when creating new tokens
 */
export const getNextTokenNumber = async (doctorId, tokenDate, session) => {
    const lastToken = await Token.findOne({
        doctorId: new mongoose.Types.ObjectId(doctorId),
        tokenDate: new Date(tokenDate.getFullYear(), tokenDate.getMonth(), tokenDate.getDate())
    })
        .sort({ tokenNumber: -1 })
        .session(session);

    return (lastToken?.tokenNumber || 0) + 1;
};

/**
 * Get all tokens for a doctor on a specific date, grouped by status
 */
export const getDoctorQueueByDate = async (doctorId, tokenDate, session) => {
    const tokens = await Token.find({
        doctorId: new mongoose.Types.ObjectId(doctorId),
        tokenDate: new Date(tokenDate.getFullYear(), tokenDate.getMonth(), tokenDate.getDate())
    })
        .session(session)
        .sort({ isEmergency: -1, createdAt: 1 });

    return {
        waiting: tokens.filter(t => t.status === TOKEN_STATUS.WAITING),
        inProgress: tokens.filter(t => t.status === TOKEN_STATUS.IN_PROGRESS),
        completed: tokens.filter(t => t.status === TOKEN_STATUS.COMPLETED),
        cancelled: tokens.filter(t => t.status === TOKEN_STATUS.CANCELLED),
        all: tokens
    };
};

/**
 * Get the current IN_PROGRESS token for a doctor (should be max 1)
 */
export const getCurrentToken = async (doctorId, session) => {
    return await Token.findOne({
        doctorId: new mongoose.Types.ObjectId(doctorId),
        status: TOKEN_STATUS.IN_PROGRESS
    }).session(session);
};

/**
 * Get queue statistics for a doctor on a specific date
 */
export const getQueueStats = async (doctorId, tokenDate, session) => {
    const queues = await getDoctorQueueByDate(doctorId, tokenDate, session);

    return {
        totalWaiting: queues.waiting.length,
        inProgress: queues.inProgress.length,
        totalCompleted: queues.completed.length,
        totalCancelled: queues.cancelled.length,
        estimatedWaitTime: queues.waiting.length * 10 // Placeholder: 10 mins per token
    };
};

/**
 * Validate doctor ownership of a token
 */
export const validateDoctorOwnership = (token, doctorId) => {
    return token.doctorId.toString() === doctorId;
};

/**
 * Ensure only one IN_PROGRESS token per doctor
 * Useful for data integrity checks
 */
export const validateSingleInProgressToken = async (doctorId, excludeTokenId = null, session) => {
    const query = {
        doctorId: new mongoose.Types.ObjectId(doctorId),
        status: TOKEN_STATUS.IN_PROGRESS
    };

    if (excludeTokenId) {
        query._id = { $ne: new mongoose.Types.ObjectId(excludeTokenId) };
    }

    const count = await Token.countDocuments(query).session(session);
    return count <= 1;
};
