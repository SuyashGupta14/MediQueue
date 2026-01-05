import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import { ROLES } from "../../utils/roles.js";
import { recalculateExpectedTimesForWaitingTokens } from "../../utils/queueTimeCalculator.js";

/**
 * Cancel Token Flow:
 * 1. Validate tokenId is a valid MongoDB ObjectId
 * 2. Fetch token inside a MongoDB transaction
 * 3. Verify token exists
 * 4. Verify token status is WAITING
 * 5. Verify requester role & permission:
 *    - PATIENT → token.patientId === req.user.id
 *    - DOCTOR → token.doctorId === req.user.id
 *    - RECEPTIONIST → allowed
 * 6. Verify token belongs to today's queue
 * 7. Update token status to CANCELLED with optional cancelReason
 * 8. Recalculate expected wait time and expected start time for:
 *    All remaining WAITING tokens of the same doctor on that day
 * 9. Commit the transaction
 * 10. Return updated queue summary
 */
export const cancelToken = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { tokenId } = req.params;
    const { cancelReason } = req.body;
    const userId = req.user.id; // From JWT token set by auth middleware
    const userRole = req.user.role; // From JWT token

    // Validation: Check if tokenId is valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(tokenId)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Invalid token ID format",
      });
    }

    // Step 1: Fetch the token
    const token = await Token.findById(tokenId).session(session);

    if (!token) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Token not found",
      });
    }

    // Validation: Verify token status is WAITING
    if (token.status !== TOKEN_STATUS.WAITING) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Token status is ${token.status}. Only WAITING tokens can be cancelled.`,
      });
    }

    // Validation: Verify token belongs to today's queue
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

    const now = new Date();

    if (
      userRole === ROLES.RECEPTIONIST &&
      token.expectedStartTime &&
      token.expectedStartTime < now
    ) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Cannot cancel a token whose time has already passed",
      });
    }

    if (token.tokenDate < tokenDateStart || token.tokenDate >= tokenDateEnd) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Token date must be today",
      });
    }

    // Security: Verify requester role & permission
    let hasPermission = false;

    if (userRole === ROLES.RECEPTIONIST) {
      // Receptionist can cancel any WAITING token
      hasPermission = true;
    } else if (userRole === ROLES.PATIENT) {
      // Patient can cancel only their own WAITING token
      if (token.patientId.toString() === userId) {
        hasPermission = true;
      }
    } else if (userRole === ROLES.DOCTOR) {
      // Doctor can cancel WAITING tokens belonging to their queue
      if (token.doctorId.toString() === userId) {
        hasPermission = true;
      }
    }

    if (!hasPermission) {
      await session.abortTransaction();
      return res.status(403).json({
        success: false,
        message: "You do not have permission to cancel this token",
      });
    }

    // Step 2: Update token status to CANCELLED
    const cancelledToken = await Token.findOneAndUpdate(
      {
        _id: tokenId,
        status: TOKEN_STATUS.WAITING,
      },
      {
        status: TOKEN_STATUS.CANCELLED,
        cancelReason: cancelReason || null,
      },
      { new: true, session }
    );

    if (!cancelledToken) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "Token was already processed or cancelled",
      });
    }

    // Step 3: Fetch doctor to get average consultation time for recalculation
    const doctor = await User.findById(token.doctorId).session(session);

    if (!doctor) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Step 4: Recalculate expected times for all remaining WAITING tokens
    // (cancelled tokens are automatically excluded since they're no longer WAITING)
    await recalculateExpectedTimesForWaitingTokens(
      token.doctorId,
      token.tokenDate,
      doctor.averageConsultationMinutes,
      session
    );

    // Commit the transaction
    await session.commitTransaction();

    // Success Response
    return res.status(200).json({
      success: true,
      message: "Token cancelled successfully",
      data: {
        cancelledToken: {
          tokenId: cancelledToken._id,
          tokenNumber: cancelledToken.tokenNumber,
          status: cancelledToken.status,
          cancelReason: cancelledToken.cancelReason,
        },
        queueUpdated: true,
      },
    });
  } catch (error) {
    // Abort transaction on any error
    await session.abortTransaction();

    console.error("Error cancelling token:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while cancelling the token",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    // Always end the session
    await session.endSession();
  }
};
