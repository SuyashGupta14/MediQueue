import mongoose from "mongoose";
import Token, { TOKEN_STATUS } from "../../models/tokenModel.js";
import User from "../../models/userModel.js";
import { ROLES } from "../../utils/roles.js";

/**
 * Create Token Flow:
 * 1. Validate doctorId and patientId are valid ObjectIds
 * 2. Fetch both users and verify roles (doctor: DOCTOR, patient: PATIENT)
 * 3. Check for existing ACTIVE tokens (WAITING or IN_PROGRESS)
 * 4. Generate next tokenNumber for the doctor for today
 * 5. Normalize tokenDate to start of today
 * 6. Create token with status WAITING
 * 7. Use MongoDB transaction to ensure atomicity
 * 8. Prevent race conditions when multiple tokens are created concurrently
 */
export const createToken = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { doctorId, patientId } = req.body;

    // Validation: Check if doctorId and patientId are provided
    if (!doctorId || !patientId) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Doctor ID and Patient ID are required",
      });
    }

    // Validation: Check if doctorId and patientId are valid MongoDB ObjectIds
    if (
      !mongoose.Types.ObjectId.isValid(doctorId) ||
      !mongoose.Types.ObjectId.isValid(patientId)
    ) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Invalid Doctor ID or Patient ID format",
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
        message:
          "The specified doctor ID does not belong to a user with DOCTOR role",
      });
    }

    // Step 2: Fetch the patient user
    const patient = await User.findById(patientId).session(session);

    if (!patient) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    // Validation: Verify patient has PATIENT role
    if (patient.role !== ROLES.PATIENT) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message:
          "The specified patient ID does not belong to a user with PATIENT role",
      });
    }

    // Step 3: Normalize tokenDate to today (start of day)
    const today = new Date();
    const tokenDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    // Step 4: Check for existing ACTIVE tokens (WAITING or IN_PROGRESS only)
    // This allows patients to rebook after their token is CANCELLED or COMPLETED
    const existingToken = await Token.findOne({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      patientId: new mongoose.Types.ObjectId(patientId),
      tokenDate,
      status: { $in: [TOKEN_STATUS.WAITING, TOKEN_STATUS.IN_PROGRESS] }
    }).session(session);

    if (existingToken) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "Patient already has an active token for this doctor today",
        data: {
          existingTokenNumber: existingToken.tokenNumber,
          existingTokenStatus: existingToken.status
        }
      });
    }

    // Step 5: Generate next tokenNumber for this doctor for today
    // Find the highest tokenNumber for this doctor on this date
    const lastToken = await Token.findOne({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      tokenDate: tokenDate,
    })
      .sort({ tokenNumber: -1 })
      .session(session);

    const nextTokenNumber = (lastToken?.tokenNumber || 0) + 1;

    // Step 6: Create the new token
    const newToken = new Token({
      doctorId: new mongoose.Types.ObjectId(doctorId),
      patientId: new mongoose.Types.ObjectId(patientId),
      tokenNumber: nextTokenNumber,
      tokenDate: tokenDate,
      status: TOKEN_STATUS.WAITING,
      actualStartTime: null,
      actualEndTime: null,
    });

    // Save the token within the transaction
    await newToken.save({ session });

    // Commit the transaction
    await session.commitTransaction();

    // Success Response
    return res.status(201).json({
      success: true,
      message: "Token created successfully",
      data: {
        token: {
          tokenId: newToken._id,
          tokenNumber: newToken.tokenNumber,
          doctorId: newToken.doctorId,
          patientId: newToken.patientId,
          status: newToken.status,
          tokenDate: newToken.tokenDate,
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
      await session.abortTransaction();
      session.endSession();

      // Retry once (safe because of unique index)
      return createToken(req, res);
    }

    return res.status(500).json({
      success: false,
      message: "An error occurred while creating the token",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    // Always end the session
    await session.endSession();
  }
};