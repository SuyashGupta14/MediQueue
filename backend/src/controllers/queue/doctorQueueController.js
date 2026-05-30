import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";

/**
 * Helper function to format token data
 * Handles both walk-in patients (patientInfo) and registered patients (patientId)
 */
const formatTokenData = (token, includePosition = false, position = 0) => {
  const isWalkIn = !token.patientId;

  const data = {
    tokenId: token._id,
    tokenNumber: token.tokenNumber,
    patientId: isWalkIn ? null : token.patientId._id,
    patientName: isWalkIn ? token.patientInfo?.name : token.patientId?.username,
    patientEmail: isWalkIn ? token.patientInfo?.email : token.patientId?.email,
    patientPhone: isWalkIn ? token.patientInfo?.phone : null,
    isWalkIn: isWalkIn,
    status: token.status,
    isEmergency: token.isEmergency || false,
    trackingLink: token.trackingLink,
    createdAt: token.createdAt,
  };

  if (includePosition) {
    data.position = position;
  }

  return data;
};

/**
 * Doctor Queue View (Today):
 * 1. Fetch doctor's tokens for today
 * 2. Separate into: IN_PROGRESS (max 1), WAITING (FIFO order), COMPLETED
 * 3. Return formatted queue data
 * 4. Supports walk-in patients
 */
export const getDoctorQueueToday = async (req, res) => {
  try {
    const doctorId = req.user.id; // From JWT token set by auth middleware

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

    // Fetch all tokens for this doctor for today
    const tokens = await Token.find({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      tokenDate: {
        $gte: tokenDateStart,
        $lt: tokenDateEnd,
      },
    })
      .populate("patientId", "username email")
      .sort({ sortOrder: 1, isEmergency: -1, createdAt: 1 });

    // Separate tokens by status
    const inProgressToken = tokens.find(
      (token) => token.status === TOKEN_STATUS.IN_PROGRESS
    );
    const waitingTokens = tokens.filter(
      (token) => token.status === TOKEN_STATUS.WAITING
    );
    const completedTokens = tokens.filter(
      (token) => token.status === TOKEN_STATUS.COMPLETED
    );
    const cancelledTokens = tokens.filter(
      (token) => token.status === TOKEN_STATUS.CANCELLED
    );

    // Format response with walk-in patient support
    const queueData = {
      inProgress: inProgressToken
        ? {
          ...formatTokenData(inProgressToken),
          actualStartTime: inProgressToken.actualStartTime,
        }
        : null,
      waiting: waitingTokens.map((token, index) =>
        formatTokenData(token, true, index + 1)
      ),
      completed: completedTokens.map((token) => ({
        ...formatTokenData(token),
        actualStartTime: token.actualStartTime,
        actualEndTime: token.actualEndTime,
      })),
      summary: {
        totalTokens: tokens.length,
        inProgressCount: inProgressToken ? 1 : 0,
        waitingCount: waitingTokens.length,
        completedCount: completedTokens.length,
        cancelledCount: cancelledTokens.length,
      },
    };

    return res.status(200).json({
      success: true,
      message: "Doctor queue retrieved successfully",
      data: queueData,
    });
  } catch (error) {
    console.error("Error fetching doctor queue:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching the queue",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
