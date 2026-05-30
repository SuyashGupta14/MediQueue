import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import Clinic from "../../models/clinicModel.js";
import { ROLES } from "../../utils/roles.js";
import crypto from "crypto";
import { sendTrackingLinkEmail } from "../../services/email/emailService.js";
import {
  broadcastTokenCreated,
  broadcastMetricsUpdate,
} from "../../services/socket/socketService.js";
import { recalculateExpectedTimesForWaitingTokens } from "../../utils/queueTimeCalculator.js";
import { updateDoctorQueueCache } from "../../services/cache/queueCacheService.js";

/**
 * Create Token Flow (Walk-in Patient Support):
 * 1. Validate doctorId is valid
 * 2. Accept patientInfo (name, phone, email) for walk-in patients
 * 3. Generate next tokenNumber for the doctor for today
 * 4. Generate trackingSlug for public tracking
 * 5. Create token with status WAITING
 */
export const createToken = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { doctorId, patientName, patientPhone, patientEmail, isEmergency } = req.body;

    // Validation: Check if doctorId is provided
    if (!doctorId) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Doctor ID is required",
      });
    }

    // Validation: Check if patient info is provided
    if (!patientName) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Patient name is required",
      });
    }

    // Validation: Check if doctorId is valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Invalid Doctor ID format",
      });
    }

    // Step 1: Fetch the doctor user
    const doctor = await User.findById(doctorId).session(session);

    if (!doctor) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Validation: Verify doctor has DOCTOR role
    if (doctor.role !== ROLES.DOCTOR) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "The specified ID does not belong to a user with DOCTOR role",
      });
    }

    // Step 2: Normalize tokenDate to today
    const today = new Date();
    const tokenDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    // Step 3: Generate next tokenNumber for this doctor for today
    const lastToken = await Token.findOne({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      tokenDate: tokenDate,
    })
      .sort({ tokenNumber: -1 })
      .session(session);

    const nextTokenNumber = (lastToken?.tokenNumber || 0) + 1;

    // Step 4: Generate tracking slug for public access
    const trackingSlug = crypto.randomBytes(8).toString('hex');

    // Step 5: Create the new token with walk-in patient info
    const newToken = new Token({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      patientId: null, // Walk-in patient, no user account
      clinicId: req.user.clinicId,
      createdBy: req.user.id,
      patientInfo: {
        name: patientName,
        phone: patientPhone || null,
        email: patientEmail || null,
      },
      tokenNumber: nextTokenNumber,
      tokenDate: tokenDate,
      status: TOKEN_STATUS.WAITING,
      isEmergency: isEmergency === true || isEmergency === 'true',
      trackingSlug: trackingSlug,
      trackingLink: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/track/${trackingSlug}`,
      actualStartTime: null,
      actualEndTime: null,
    });

    // Save the token within the transaction
    await newToken.save({ session });

    // Increment tokensThisMonth count for the clinic within the session
    await Clinic.findByIdAndUpdate(
      req.user.clinicId,
      { $inc: { "usage.tokensThisMonth": 1 } },
      { session }
    );

    // Recalculate expected times for all WAITING tokens of this doctor today
    await recalculateExpectedTimesForWaitingTokens(
      doctorId,
      tokenDate,
      doctor.averageConsultationMinutes || 15,
      session
    );

    // Commit the transaction
    await session.commitTransaction();

    // Update active queue cache in Redis asynchronously
    updateDoctorQueueCache(doctorId, tokenDate).catch(err => {
      console.error("[Redis Cache] Failed to update queue cache on token creation:", err);
    });

    // Socket.io broadcast should never fail the request
    try {
      const tokenData = {
        tokenId: newToken._id,
        tokenNumber: newToken.tokenNumber,
        patientName: newToken.patientInfo.name,
        patientPhone: newToken.patientInfo.phone,
        status: newToken.status,
        isEmergency: newToken.isEmergency,
        tokenDate: newToken.tokenDate,
        trackingSlug: newToken.trackingSlug,
        trackingLink: newToken.trackingLink,
        createdAt: newToken.createdAt,
      };

      broadcastTokenCreated(req.user.clinicId, doctorId, tokenData);

      const todayTokens = await Token.countDocuments({
        clinicId: req.user.clinicId,
        tokenDate: tokenDate,
      });

      broadcastMetricsUpdate(req.user.clinicId, {
        totalTokensToday: todayTokens,
        event: "TOKEN_CREATED",
      });
    } catch (socketError) {
      console.error("Socket broadcast error:", socketError);
    }

    // Send tracking link email if patient has email (async, non-blocking)
    if (patientEmail) {
      const clinic = await Clinic.findById(req.user.clinicId);
      sendTrackingLinkEmail({
        to: patientEmail,
        patientName: patientName,
        tokenNumber: newToken.tokenNumber,
        trackingLink: newToken.trackingLink,
        clinicName: clinic?.name || 'Clinic',
        doctorName: doctor.username
      }).catch(err => console.error('Email send error:', err));
    }

    // Success Response
    return res.status(201).json({
      success: true,
      message: patientEmail ? "Token created and tracking link sent!" : "Token created successfully",
      data: {
        token: {
          tokenId: newToken._id,
          tokenNumber: newToken.tokenNumber,
          patientName: newToken.patientInfo.name,
          patientPhone: newToken.patientInfo.phone,
          status: newToken.status,
          isEmergency: newToken.isEmergency,
          tokenDate: newToken.tokenDate,
          trackingSlug: newToken.trackingSlug,
          trackingLink: newToken.trackingLink,
          emailSent: !!patientEmail,
          createdAt: newToken.createdAt,
        },
      },
    });
  } catch (error) {
    // Abort transaction on any error
    await session.abortTransaction();

    console.error("Error creating token:", error);

    // Handle duplicate key error for unique constraint
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Token creation conflict, please try again",
      });
    }

    return res.status(500).json({
      success: false,
      message: "An error occurred while creating the token",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    await session.endSession();
  }
};