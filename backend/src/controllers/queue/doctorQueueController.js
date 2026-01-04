import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";

/**
 * Doctor Queue View (Today):
 * 1. Fetch doctor's tokens for today
 * 2. Separate into: IN_PROGRESS (max 1), WAITING (FIFO order), COMPLETED
 * 3. Return formatted queue data
 * 4. Read-only (no mutations)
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
      .sort({ createdAt: 1 });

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

    // Format response
    const queueData = {
      inProgress: inProgressToken
        ? {
            tokenId: inProgressToken._id,
            tokenNumber: inProgressToken.tokenNumber,
            patientId: inProgressToken.patientId._id,
            patientName: inProgressToken.patientId.username,
            patientEmail: inProgressToken.patientId.email,
            status: inProgressToken.status,
            actualStartTime: inProgressToken.actualStartTime,
          }
        : null,
      waiting: waitingTokens.map((token) => ({
        tokenId: token._id,
        tokenNumber: token.tokenNumber,
        patientId: token.patientId._id,
        patientName: token.patientId.username,
        patientEmail: token.patientId.email,
        status: token.status,
        position: waitingTokens.indexOf(token) + 1,
      })),
      completed: completedTokens.map((token) => ({
        tokenId: token._id,
        tokenNumber: token.tokenNumber,
        patientId: token.patientId._id,
        patientName: token.patientId.username,
        status: token.status,
        actualStartTime: token.actualStartTime,
        actualEndTime: token.actualEndTime,
      })),
      summary: {
        totalTokens: tokens.length,
        inProgressCount: inProgressToken ? 1 : 0,
        waitingCount: waitingTokens.length,
        completedCount: completedTokens.length,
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
