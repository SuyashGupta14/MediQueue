import crypto from "crypto";
import mongoose from "mongoose";
import Clinic from "../../models/clinicModel.js";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import { sendTrackingLinkEmail } from "../../services/email/emailService.js";
import { ROLES } from "../../utils/roles.js";

/**
 * Create Token Flow:
 * 1. Validate doctorId is valid
 * 2. Accept either walk-in patientInfo or a registered patientId
 * 3. Verify doctor and optional patient roles
 * 4. Check for existing active tokens for registered patients
 * 5. Generate next tokenNumber for the doctor for today
 * 6. Create token with status WAITING inside a transaction
 */
export const createToken = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      doctorId,
      patientId,
      patientName,
      patientPhone,
      patientEmail,
    } = req.body;

    if (!doctorId) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Doctor ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Invalid Doctor ID format",
      });
    }

    const doctor = await User.findById(doctorId).session(session);

    if (!doctor) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    if (doctor.role !== ROLES.DOCTOR) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "The specified ID does not belong to a user with DOCTOR role",
      });
    }

    const today = new Date();
    const tokenDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    let patient = null;
    const hasPatientId = Boolean(patientId);

    if (hasPatientId) {
      if (!mongoose.Types.ObjectId.isValid(patientId)) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "Invalid Patient ID format",
        });
      }

      patient = await User.findById(patientId).session(session);

      if (!patient) {
        await session.abortTransaction();
        return res.status(404).json({
          success: false,
          message: "Patient not found",
        });
      }

      if (patient.role !== ROLES.PATIENT) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message:
            "The specified patient ID does not belong to a user with PATIENT role",
        });
      }

      const existingToken = await Token.findOne({
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientId: new mongoose.Types.ObjectId(patientId),
        tokenDate,
        status: { $in: [TOKEN_STATUS.WAITING, TOKEN_STATUS.IN_PROGRESS] },
      }).session(session);

      if (existingToken) {
        await session.abortTransaction();
        return res.status(409).json({
          success: false,
          message: "Patient already has an active token for this doctor today",
          data: {
            existingTokenNumber: existingToken.tokenNumber,
            existingTokenStatus: existingToken.status,
          },
        });
      }
    }

    const walkInPatientName = typeof patientName === "string" ? patientName.trim() : "";

    if (!hasPatientId && !walkInPatientName) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Patient name is required",
      });
    }

    const lastToken = await Token.findOne({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      tokenDate,
    })
      .sort({ tokenNumber: -1 })
      .session(session);

    const nextTokenNumber = (lastToken?.tokenNumber || 0) + 1;
    const trackingSlug = crypto.randomBytes(8).toString("hex");

    const resolvedPatientInfo = hasPatientId
      ? {
          name: patient.username,
          phone: patient.phone || null,
          email: patient.email || null,
        }
      : {
          name: walkInPatientName,
          phone: patientPhone || null,
          email: patientEmail || null,
        };

    const newToken = new Token({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      patientId: hasPatientId ? new mongoose.Types.ObjectId(patientId) : null,
      clinicId: req.user.clinicId,
      createdBy: req.user.id,
      patientInfo: resolvedPatientInfo,
      tokenNumber: nextTokenNumber,
      tokenDate,
      status: TOKEN_STATUS.WAITING,
      trackingSlug,
      trackingLink: `${process.env.FRONTEND_URL || "http://localhost:5173"}/track/${trackingSlug}`,
      actualStartTime: null,
      actualEndTime: null,
    });

    await newToken.save({ session });
    await session.commitTransaction();

    const notificationEmail = resolvedPatientInfo.email;

    if (notificationEmail) {
      const clinic = await Clinic.findById(req.user.clinicId);

      sendTrackingLinkEmail({
        to: notificationEmail,
        patientName: resolvedPatientInfo.name,
        tokenNumber: newToken.tokenNumber,
        trackingLink: newToken.trackingLink,
        clinicName: clinic?.name || "Clinic",
        doctorName: doctor.username,
      }).catch((err) => console.error("Email send error:", err));
    }

    return res.status(201).json({
      success: true,
      message: notificationEmail
        ? "Token created and tracking link sent!"
        : "Token created successfully",
      data: {
        token: {
          tokenId: newToken._id,
          tokenNumber: newToken.tokenNumber,
          patientName: newToken.patientInfo.name,
          patientPhone: newToken.patientInfo.phone,
          patientEmail: newToken.patientInfo.email,
          patientId: newToken.patientId,
          status: newToken.status,
          tokenDate: newToken.tokenDate,
          trackingSlug: newToken.trackingSlug,
          trackingLink: newToken.trackingLink,
          emailSent: !!notificationEmail,
          createdAt: newToken.createdAt,
        },
      },
    });
  } catch (error) {
    await session.abortTransaction();

    console.error("Error creating token:", error);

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