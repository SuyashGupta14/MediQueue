import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import { updateDoctorQueueCache, clearActiveTokenCache } from "../../services/cache/queueCacheService.js";
import {
  broadcastConsultationEnded,
  broadcastMetricsUpdate,
  broadcastTrackingUpdate,
} from "../../services/socket/socketService.js";
import {
  calculateConsultationDuration,
  calculateNewAverage,
  recalculateExpectedTimesForWaitingTokens,
} from "../../utils/queueTimeCalculator.js";

/**
 * End Consultation Flow:
 * 1. Mark current token as COMPLETED
 * 2. Calculate consultation duration and update doctor's average
 * 3. Recalculate expected times for all WAITING tokens
 * 4. Move next WAITING token to IN_PROGRESS
 * 5. Use MongoDB transaction to ensure atomicity
 * 6. Prevent race conditions (double clicks, concurrent requests)
 */
export const endConsultation = async (req, res) => {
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

    // Step 1: Fetch the current token
    const currentToken = await Token.findById(tokenId).session(session);

    if (!currentToken) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Token not found",
      });
    }

    // Security: Verify that the token belongs to the requesting doctor
    if (currentToken.doctorId.toString() !== doctorId) {
      await session.abortTransaction();
      return res.status(403).json({
        success: false,
        message: "You can only end consultations for your own tokens",
      });
    }

    // Security: Verify the token is actually IN_PROGRESS before marking as completed
    if (currentToken.status !== TOKEN_STATUS.IN_PROGRESS) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Token status is ${currentToken.status}. Only IN_PROGRESS tokens can be completed.`,
      });
    }

    // Safety check: ensure exactly one IN_PROGRESS token exists for this doctor TODAY
    const tokenDateStart = new Date(
      currentToken.tokenDate.getFullYear(),
      currentToken.tokenDate.getMonth(),
      currentToken.tokenDate.getDate()
    );
    const tokenDateEnd = new Date(
      currentToken.tokenDate.getFullYear(),
      currentToken.tokenDate.getMonth(),
      currentToken.tokenDate.getDate() + 1
    );

    const activeCount = await Token.countDocuments({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      status: TOKEN_STATUS.IN_PROGRESS,
      tokenDate: {
        $gte: tokenDateStart,
        $lt: tokenDateEnd,
      },
    }).session(session);

    if (activeCount !== 1) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "Queue state inconsistent. Please refresh and try again.",
      });
    }

    // Step 2: Mark the current token as COMPLETED with end time
    const endTime = new Date();
    const completedToken = await Token.findOneAndUpdate(
      {
        _id: tokenId,
        status: TOKEN_STATUS.IN_PROGRESS
      },
      {
        status: TOKEN_STATUS.COMPLETED,
        actualEndTime: endTime,
      },
      { new: true, session }
    );

    if (!completedToken) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "Consultation was already completed or is not in progress",
      });
    }

    if (!completedToken.actualStartTime) {
      throw new Error("Token has no actualStartTime");
    }

    // Step 3: Calculate consultation duration and update doctor's metrics
    const durationMinutes = calculateConsultationDuration(
      completedToken.actualStartTime,
      endTime
    );

    // Fetch doctor to get current metrics
    const doctor = await User.findById(doctorId).session(session);

    const newAverage = calculateNewAverage(
      doctor.averageConsultationMinutes,
      doctor.totalConsultations,
      durationMinutes
    );

    // Update doctor's consultation metrics
    await User.findByIdAndUpdate(
      doctorId,
      {
        averageConsultationMinutes: newAverage,
        totalConsultations: doctor.totalConsultations + 1,
      },
      { session }
    );

    // Step 4: Recalculate expected times for all WAITING tokens
    await recalculateExpectedTimesForWaitingTokens(
      doctorId,
      currentToken.tokenDate,
      newAverage,
      session
    );

    // Step 5: Find the next WAITING token for this doctor (Emergency first, then FIFO)
    const nextToken = await Token.findOne({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      status: TOKEN_STATUS.WAITING,
      tokenDate: currentToken.tokenDate,
      actualStartTime: null,
      actualEndTime: null,
    })
      .sort({ isEmergency: -1, createdAt: 1 })
      .session(session);

    // Step 6: If a next token exists, move it to IN_PROGRESS
    let startTime = null;

    if (nextToken) {
      startTime = new Date();

      await Token.findByIdAndUpdate(
        nextToken._id,
        {
          status: TOKEN_STATUS.IN_PROGRESS,
          actualStartTime: startTime,
        },
        { session }
      );
    }

    // Commit the transaction
    await session.commitTransaction();

    // Update active queue cache and clear patient active token mapping asynchronously
    updateDoctorQueueCache(doctorId, currentToken.tokenDate).catch(err => {
      console.error("[Redis Cache] Failed to update queue cache on consultation end:", err);
    });
    clearActiveTokenCache(completedToken.patientId, completedToken.trackingSlug).catch(err => {
      console.error("[Redis Cache] Failed to clear token cache on consultation end:", err);
    });

    // Socket.io broadcast should never fail the request
    try {
      const completedTokenData = {
        tokenId: completedToken._id,
        tokenNumber: completedToken.tokenNumber,
        status: completedToken.status,
        isEmergency: completedToken.isEmergency || false,
        actualEndTime: completedToken.actualEndTime,
        durationMinutes,
      };

      const nextTokenData = nextToken
        ? {
            tokenId: nextToken._id,
            tokenNumber: nextToken.tokenNumber,
            status: TOKEN_STATUS.IN_PROGRESS,
            isEmergency: nextToken.isEmergency || false,
            actualStartTime: startTime,
          }
        : null;

      const doctorMetrics = {
        averageConsultationMinutes: Number(newAverage.toFixed(2)),
        totalConsultations: doctor.totalConsultations + 1,
      };

      broadcastConsultationEnded(
        req.user.clinicId,
        doctorId,
        completedTokenData,
        nextTokenData,
        doctorMetrics
      );

      // --- Patient tracking page instant updates ---

      // 1. Notify the completed patient
      if (completedToken.trackingSlug) {
        broadcastTrackingUpdate(completedToken.trackingSlug, {
          token: {
            tokenNumber: completedToken.tokenNumber,
            status: TOKEN_STATUS.COMPLETED,
            patientName: completedToken.patientInfo?.name || 'Patient',
            isEmergency: completedToken.isEmergency || false,
            tokenDate: completedToken.tokenDate,
            actualStartTime: completedToken.actualStartTime,
            actualEndTime: completedToken.actualEndTime,
          },
          queue: { position: null, waitingAhead: 0, estimatedWaitMinutes: null },
          doctor: { name: null },
          clinic: { name: null },
        });
      }

      // 2. Notify the next patient (now IN_PROGRESS)
      if (nextToken && nextToken.trackingSlug) {
        broadcastTrackingUpdate(nextToken.trackingSlug, {
          token: {
            tokenNumber: nextToken.tokenNumber,
            status: TOKEN_STATUS.IN_PROGRESS,
            patientName: nextToken.patientInfo?.name || 'Patient',
            isEmergency: nextToken.isEmergency || false,
            tokenDate: nextToken.tokenDate,
            actualStartTime: startTime,
            actualEndTime: null,
          },
          queue: { position: null, waitingAhead: 0, estimatedWaitMinutes: null },
          doctor: { name: null },
          clinic: { name: null },
        });
      }

      // 3. Notify all remaining WAITING patients with accurate estimated wait times
      // newAverage is the updated doctor avg after this consultation
      const avgMin = newAverage || 15;
      const remainingWaiting = await Token.find({
        doctorId: new mongoose.Types.ObjectId(doctorId),
        tokenDate: currentToken.tokenDate,
        status: TOKEN_STATUS.WAITING,
        trackingSlug: { $ne: null },
      }).sort({ isEmergency: -1, createdAt: 1 });

      remainingWaiting.forEach((wt, index) => {
        if (wt.trackingSlug) {
          // If nextToken was auto-started (IN_PROGRESS), remaining patients wait:
          //   (index+1) * avgMin  (1 full slot for current + index ahead in WAITING)
          // If no nextToken (doctor idle after end), patient at index 0 is next
          //   with 0 wait, others wait index * avgMin
          const estimatedWaitMinutes = nextToken
            ? Math.round((index + 1) * avgMin)
            : Math.round(index * avgMin);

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
              estimatedWaitMinutes,
            },
            doctor: { name: null },
            clinic: { name: null },
          });
        }
      });

      const todayTokens = await Token.countDocuments({
        clinicId: req.user.clinicId,
        tokenDate: currentToken.tokenDate,
      });

      const completedToday = await Token.countDocuments({
        clinicId: req.user.clinicId,
        tokenDate: currentToken.tokenDate,
        status: TOKEN_STATUS.COMPLETED,
      });

      broadcastMetricsUpdate(req.user.clinicId, {
        totalTokensToday: todayTokens,
        completedToday,
        event: "CONSULTATION_ENDED",
      });
    } catch (socketError) {
      console.error("Socket broadcast error:", socketError);
    }

    // Success Response
    return res.status(200).json({
      success: true,
      message: "Consultation ended successfully",
      data: {
        completedToken: {
          tokenId: completedToken._id,
          tokenNumber: completedToken.tokenNumber,
          status: completedToken.status,
          actualEndTime: completedToken.actualEndTime,
          durationMinutes: durationMinutes,
        },
        doctorMetrics: {
          averageConsultationMinutes: Number(newAverage.toFixed(2)),
          totalConsultations: doctor.totalConsultations + 1,
        },
        nextToken: nextToken
          ? {
              tokenId: nextToken._id,
              tokenNumber: nextToken.tokenNumber,
              patientId: nextToken.patientId,
              status: TOKEN_STATUS.IN_PROGRESS,
              actualStartTime: nextToken.actualStartTime,
            }
          : null,
        queueInfo: {
          message: nextToken
            ? `Patient ${nextToken.tokenNumber} moved to consultation`
            : "Queue is now empty",
        },
      },
    });
  } catch (error) {
    // Abort transaction on any error
    await session.abortTransaction();

    console.error("Error ending consultation:", error);

    return res.status(500).json({
      success: false,
      message: "An error occurred while ending the consultation",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    // Always end the session
    session.endSession();
  }
};
