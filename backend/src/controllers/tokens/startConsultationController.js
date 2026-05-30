import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import { broadcastConsultationStarted, broadcastTrackingUpdate } from "../../services/socket/socketService.js";
import { updateDoctorQueueCache } from "../../services/cache/queueCacheService.js";

/**
 * Start Consultation Flow:
 * 1. Verify token belongs to the requesting doctor
 * 2. Verify token is in WAITING status
 * 3. Verify doctor has no other IN_PROGRESS token
 * 4. Verify token date is today
 * 5. Mark token as IN_PROGRESS and set actualStartTime
 * 6. Use MongoDB transaction to ensure atomicity
 * 7. Prevent race conditions (double clicks, concurrent requests)
 */
export const startConsultation = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { tokenId } = req.params;
    const doctorId = req.user.id; // From JWT token set by auth middleware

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

    // Security: Verify that the token belongs to the requesting doctor
    if (token.doctorId.toString() !== doctorId) {
      await session.abortTransaction();
      return res.status(403).json({
        success: false,
        message: "You can only start consultations for your own tokens",
      });
    }

    // Validation: Verify the token is in WAITING status
    if (token.status !== TOKEN_STATUS.WAITING) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Token status is ${token.status}. Only WAITING tokens can be started.`,
      });
    }

    // Validation: Verify token date is today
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

    if (token.tokenDate < tokenDateStart || token.tokenDate >= tokenDateEnd) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Token date must be today",
      });
    }

    // Safety check: Ensure doctor does not have any other IN_PROGRESS token TODAY
    const activeTokenCount = await Token.countDocuments({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      status: TOKEN_STATUS.IN_PROGRESS,
      tokenDate: {
        $gte: tokenDateStart,
        $lt: tokenDateEnd,
      },
    }).session(session);

    if (activeTokenCount !== 0) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message:
          "You already have a consultation in progress. Please complete it before starting a new one.",
      });
    }

    // Step 2: Mark the token as IN_PROGRESS and set actualStartTime
    const startTime = new Date();
    const startedToken = await Token.findOneAndUpdate(
      {
        _id: tokenId,
        status: TOKEN_STATUS.WAITING
      },
      {
        status: TOKEN_STATUS.IN_PROGRESS,
        actualStartTime: startTime
      },
      { new: true, session }
    );

    if (!startedToken) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: 'Token was already started by another request'
      });
    }

    // Commit the transaction
    await session.commitTransaction();

    // Update active queue cache in Redis asynchronously
    updateDoctorQueueCache(doctorId, startedToken.tokenDate).catch(err => {
      console.error("[Redis Cache] Failed to update queue cache on consultation start:", err);
    });

    // Socket.io broadcast should never fail the request
    try {
      const tokenData = {
        tokenId: startedToken._id,
        tokenNumber: startedToken.tokenNumber,
        patientId: startedToken.patientId,
        status: startedToken.status,
        isEmergency: startedToken.isEmergency || false,
        actualStartTime: startedToken.actualStartTime,
      };

      broadcastConsultationStarted(req.user.clinicId, doctorId, tokenData);

      // Notify the started patient's tracking page instantly
      if (startedToken.trackingSlug) {
        broadcastTrackingUpdate(startedToken.trackingSlug, {
          token: {
            tokenNumber: startedToken.tokenNumber,
            status: TOKEN_STATUS.IN_PROGRESS,
            patientName: startedToken.patientInfo?.name || 'Patient',
            isEmergency: startedToken.isEmergency || false,
            tokenDate: startedToken.tokenDate,
            actualStartTime: startedToken.actualStartTime,
            actualEndTime: null,
          },
          queue: { position: null, waitingAhead: 0, estimatedWaitMinutes: null },
          doctor: { name: null },
          clinic: { name: null },
        });
      }

      // Notify all remaining WAITING patients with accurate estimated wait times
      // The started token is now IN_PROGRESS (full slot remaining = avgMinutes)
      // Patient at position index+1 waits: avgMinutes (current) + index * avgMinutes
      const doctor = await User.findById(doctorId);
      const avgMinutes = doctor?.averageConsultationMinutes || 15;

      const waitingTokens = await Token.find({
        doctorId: new mongoose.Types.ObjectId(doctorId),
        tokenDate: startedToken.tokenDate,
        status: TOKEN_STATUS.WAITING,
        trackingSlug: { $ne: null },
      }).sort({ isEmergency: -1, createdAt: 1 });

      waitingTokens.forEach((wt, index) => {
        if (wt.trackingSlug) {
          broadcastTrackingUpdate(wt.trackingSlug, {
            token: {
              tokenNumber: wt.tokenNumber,
              status: TOKEN_STATUS.WAITING,
              patientName: wt.patientInfo?.name || 'Patient',
              isEmergency: wt.isEmergency || false,
              tokenDate: wt.tokenDate,
              actualStartTime: null,
              actualEndTime: null,
            },
            queue: {
              position: index + 1,
              waitingAhead: index,
              // (index+1) * avgMinutes: 1 IN_PROGRESS (full) + index waiting ahead
              estimatedWaitMinutes: Math.round((index + 1) * avgMinutes),
            },
            doctor: { name: null },
            clinic: { name: null },
          });
        }
      });
    } catch (socketError) {
      console.error('Socket broadcast error:', socketError);
    }

    // Success Response
    return res.status(200).json({
      success: true,
      message: "Consultation started successfully",
      data: {
        token: {
          tokenId: startedToken._id,
          tokenNumber: startedToken.tokenNumber,
          patientId: startedToken.patientId,
          status: startedToken.status,
          isEmergency: startedToken.isEmergency || false,
          actualStartTime: startedToken.actualStartTime,
          tokenDate: startedToken.tokenDate,
        },
      },
    });
  } catch (error) {
    // Abort transaction on any error
    await session.abortTransaction();

    console.error("Error starting consultation:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while starting the consultation",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    // Always end the session
    await session.endSession();
  }
};
