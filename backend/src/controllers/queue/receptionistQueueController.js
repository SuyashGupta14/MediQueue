import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";

/**
 * Helper function to format token data
 * Handles both walk-in patients (patientInfo) and registered patients (patientId)
 */
const formatTokenData = (token, includePosition = false, position = 0) => {
  // For walk-in patients, use patientInfo; for registered patients, use populated patientId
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
 * Receptionist Queue View:
 * 1. Validate doctorId and date query parameters
 * 2. Fetch all tokens for the specified doctor and date
 * 3. Group tokens by status
 * 4. Return full queue data
 * 5. Supports walk-in patients (patientInfo) and registered patients (patientId)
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
    // Parse and validate the date safely using local timezone to avoid UTC shifts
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
    // TODO: Add clinicId filter once all tokens have clinicId populated
    const tokens = await Token.find({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      tokenDate: {
        $gte: tokenDateStart,
        $lt: tokenDateEnd,
      },
    })
      .populate("patientId", "username email")
      .sort({ sortOrder: 1, isEmergency: -1, createdAt: 1 });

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

    // Format response with walk-in patient support
    const queueData = {
      doctorId: doctorId,
      date: date,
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
      cancelled: cancelledTokens.map((token) => ({
        ...formatTokenData(token),
        cancelReason: token.cancelReason,
      })),
      summary: {
        totalTokens: tokens.length,
        waitingCount: waitingTokens.length,
        inProgressCount: inProgressToken ? 1 : 0,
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