import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";

/**
 * Receptionist Queue View:
 * 1. Validate doctorId and date query parameters
 * 2. Fetch all tokens for the specified doctor and date
 * 3. Group tokens by status
 * 4. Return full queue data
 * 5. Read-only (no mutations)
 */
export const getReceptionistQueue = async (req, res) => {
  try {
    const { doctorId, date } = req.query;

    // Validation: Check if doctorId and date are provided
    if (!doctorId || !date) {
      return res.status(400).json({
        success: false,
        message: "Doctor ID and date are required query parameters",
      });
    }

    // Validation: Check if doctorId is valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID format",
      });
    }

    // Parse and validate the date
    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD or ISO 8601 format",
      });
    }

    // Normalize the provided date to start of day
    const tokenDateStart = new Date(
      parsedDate.getFullYear(),
      parsedDate.getMonth(),
      parsedDate.getDate()
    );
    const tokenDateEnd = new Date(
      parsedDate.getFullYear(),
      parsedDate.getMonth(),
      parsedDate.getDate() + 1
    );

    // Fetch all tokens for the specified doctor and date
    const tokens = await Token.find({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      tokenDate: {
        $gte: tokenDateStart,
        $lt: tokenDateEnd,
      },
    })
      .populate("patientId", "username email")
      .sort({ createdAt: 1 });

    // Group tokens by status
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

    // Format response
    const queueData = {
      doctorId: doctorId,
      date: date,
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
        createdAt: token.createdAt,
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
      cancelled: cancelledTokens.map((token) => ({
        tokenId: token._id,
        tokenNumber: token.tokenNumber,
        patientId: token.patientId._id,
        patientName: token.patientId.username,
        status: token.status,
        cancelReason: token.cancelReason,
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
      message: "Queue retrieved successfully",
      data: queueData,
    });
  } catch (error) {
    console.error("Error fetching receptionist queue:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching the queue",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
