import Token, { TOKEN_STATUS } from '../models/tokenModel.js';
import User from '../models/userModel.js';
import mongoose from 'mongoose';

/**
 * Calculate consultation duration in minutes (ceiling)
 * @param {Date} startTime - Actual start time
 * @param {Date} endTime - Actual end time
 * @returns {number} Duration in minutes (rounded up)
 */
export const calculateConsultationDuration = (startTime, endTime) => {
  const durationMs = endTime - startTime;
  const durationMinutes = durationMs / (1000 * 60);
  return Math.ceil(durationMinutes);
};

/**
 * Calculate rolling average consultation time for a doctor
 * @param {number} currentAverage - Current average in minutes
 * @param {number} totalConsultations - Total completed consultations
 * @param {number} newDuration - Duration of newly completed consultation
 * @returns {number} Updated average in minutes
 */
export const calculateNewAverage = (
  currentAverage,
  totalConsultations,
  newDuration
) => {
  const newAverage =
    (currentAverage * totalConsultations + newDuration) /
    (totalConsultations + 1);
  return newAverage;
};

/**
 * Recalculate expected times for all WAITING tokens of a doctor on a specific date
 * Must be called within a MongoDB transaction
 * @param {ObjectId} doctorId - Doctor's ID
 * @param {Date} tokenDate - Token date (normalized to start of day)
 * @param {number} averageConsultationMinutes - Doctor's average consultation time
 * @param {Object} session - MongoDB session for transaction
 * @returns {Promise<void>}
 */
export const recalculateExpectedTimesForWaitingTokens = async (
  doctorId,
  tokenDate,
  averageConsultationMinutes,
  session
) => {
  // Fetch all WAITING tokens for this doctor on this date, sorted by emergency priority first, then creation order
  const waitingTokens = await Token.find({
    doctorId: new mongoose.Types.ObjectId(doctorId),
    tokenDate: tokenDate,
    status: TOKEN_STATUS.WAITING,
  })
    .sort({ isEmergency: -1, createdAt: 1 })
    .session(session);

  // Get current time
  const now = new Date();

  // Update each WAITING token with calculated expected times
  for (let i = 0; i < waitingTokens.length; i++) {
    const position = i + 1; // Position starts from 1
    const expectedWaitMinutes = position * averageConsultationMinutes;
    const expectedStartTime = new Date(
      now.getTime() + expectedWaitMinutes * 60 * 1000
    );

    await Token.findByIdAndUpdate(
      waitingTokens[i]._id,
      {
        expectedWaitMinutes: expectedWaitMinutes,
        expectedStartTime: expectedStartTime,
      },
      { session }
    );
  }
};
