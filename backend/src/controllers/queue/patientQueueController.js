import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import { getPatientTokenDataFromCache } from "../../services/cache/queueCacheService.js";

/**
 * Patient Token View:
 * 1. Fetch patient's active token for today (WAITING or IN_PROGRESS)
 * 2. Calculate patient's position in queue (among WAITING tokens)
 * 3. Return token details and queue position
 * 4. Read-only (no mutations)
 */
export const getPatientMyToken = async (req, res) => {
  try {
    const patientId = req.user.id; // From JWT token set by auth middleware

    // Try to serve from Redis cache first
    try {
        const cachedData = await getPatientTokenDataFromCache(patientId);
        if (cachedData) {
            return res.status(200).json(cachedData);
        }
    } catch (cacheError) {
        console.error('Redis read error in getPatientMyToken, falling back to MongoDB:', cacheError);
    }

    // Normalize today's date to start of day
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

    // Fetch patient's active token for today (WAITING or IN_PROGRESS)
    const activeToken = await Token.findOne({
      patientId: new mongoose.Types.ObjectId(patientId),
      tokenDate: {
        $gte: tokenDateStart,
        $lt: tokenDateEnd,
      },
      status: {
        $in: [TOKEN_STATUS.WAITING, TOKEN_STATUS.IN_PROGRESS],
      },
    }).populate("doctorId", "username email");

    if (!activeToken) {
      return res.status(404).json({
        success: true,
        message: "No active token found for today",
        data: {
          token: null,
          queuePosition: null,
        },
      });
    }

    // Calculate queue position if token is WAITING
    let queuePosition = null;

    if (activeToken.status === TOKEN_STATUS.WAITING) {
      // Support queue shuffling: fetch all waiting tokens sorted by sortOrder then tokenNumber
      const waitingTokens = await Token.find({
        doctorId: activeToken.doctorId._id,
        tokenDate: {
          $gte: tokenDateStart,
          $lt: tokenDateEnd,
        },
        status: TOKEN_STATUS.WAITING
      }).sort({ sortOrder: 1, isEmergency: -1, createdAt: 1 }).select('_id');

      const positionIndex = waitingTokens.findIndex(t => t._id.toString() === activeToken._id.toString());
      queuePosition = positionIndex !== -1 ? positionIndex + 1 : null;
    }

    // Format response
    const tokenData = {
      tokenId: activeToken._id,
      tokenNumber: activeToken.tokenNumber,
      doctorId: activeToken.doctorId._id,
      doctorName: activeToken.doctorId.username,
      doctorEmail: activeToken.doctorId.email,
      status: activeToken.status,
      isEmergency: activeToken.isEmergency || false,
      tokenDate: activeToken.tokenDate,
      actualStartTime: activeToken.actualStartTime,
      actualEndTime: activeToken.actualEndTime,
    };

    return res.status(200).json({
      success: true,
      message: "Patient token retrieved successfully",
      data: {
        token: tokenData,
        queuePosition: queuePosition,
      },
    });
  } catch (error) {
    console.error("Error fetching patient token:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching your token",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
