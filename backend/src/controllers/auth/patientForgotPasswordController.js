import bcrypt from 'bcryptjs';
import User from '../../models/userModel.js';
import { sendPatientResetPasswordEmail } from '../../services/email/emailService.js';
import { validatePasswordStrength } from '../../utils/passwordValidator.js';
import { generateSecret, generateTOTP, verifyTOTP } from '../../utils/totp.js';

/**
 * Request TOTP password reset code for Patient (gated by CSPRNG generator and request limits)
 * POST /api/patient-auth/forgot-password
 */
export const patientForgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email address is required'
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const user = await User.findOne({ email: normalizedEmail });

        if (!user) {
            // Return success anyway for security if email doesn't exist at all
            return res.status(200).json({
                success: true,
                message: 'If that email address is registered, we have sent a 6-digit verification code.'
            });
        }

        if (user.role !== 'PATIENT') {
            return res.status(400).json({
                success: false,
                message: 'Email not registered'
            });
        }

        const patient = user;

        // If user logged in using Google OAuth exclusively, prevent password reset
        if (patient.authProvider === 'google' && !patient.password) {
            return res.status(400).json({
                success: false,
                message: 'This account uses Google Login. Please sign in using Google.'
            });
        }

        const now = new Date();

        // 1. Lockout Check
        if (patient.otpLockoutUntil && patient.otpLockoutUntil > now) {
            const minutesLeft = Math.ceil((patient.otpLockoutUntil - now) / 60000);
            return res.status(429).json({
                success: false,
                message: `Too many failed attempts. Try again in ${minutesLeft} minute(s).`
            });
        }

        // 2. Throttling: Min 60 seconds between requests
        if (patient.otpRequestLastAt && (now - patient.otpRequestLastAt) < 60000) {
            const secondsLeft = Math.ceil((60000 - (now - patient.otpRequestLastAt)) / 1000);
            return res.status(429).json({
                success: false,
                message: `Please wait ${secondsLeft} second(s) before requesting another code.`
            });
        }

        // 3. Rate limiting: Max 5 requests per hour
        let requestCount = patient.otpRequestCount || 0;
        let lastRequestAt = patient.otpRequestLastAt;

        if (lastRequestAt && (now - lastRequestAt) > 3600000) {
            // Reset count if last request was over an hour ago
            requestCount = 0;
        }

        if (requestCount >= 5) {
            const resetTime = new Date(lastRequestAt.getTime() + 3600000);
            const minutesLeft = Math.ceil((resetTime - now) / 60000);
            return res.status(429).json({
                success: false,
                message: `Hourly code request limit exceeded. Try again in ${minutesLeft} minute(s).`
            });
        }

        // Generate CSPRNG TOTP secret
        const secret = generateSecret();
        const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 mins expiry for request window

        patient.forgotPasswordSecret = secret;
        patient.forgotPasswordSecretExpiry = expiry;
        patient.isOTPVerified = false; // Reset verification gate
        patient.otpAttempts = 0; // Clear attempts
        patient.otpRequestCount = requestCount + 1;
        patient.otpRequestLastAt = now;
        await patient.save();

        // Calculate current TOTP code using the shared secret
        const totpCode = generateTOTP(secret);

        // Send patient reset email
        const emailResult = await sendPatientResetPasswordEmail(
            normalizedEmail,
            totpCode,
            patient.username
        );

        if (!emailResult.success) {
            console.error('Failed to send patient forgot password email:', emailResult.error);
            return res.status(500).json({
                success: false,
                message: 'Failed to send password reset email. Please try again later.'
            });
        }

        res.status(200).json({
            success: true,
            message: 'If that email address is registered, we have sent a 6-digit verification code.',
            otp: process.env.NODE_ENV === 'development' ? totpCode : undefined
        });

    } catch (error) {
        console.error('Patient forgot password request error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Verify OTP code for Patient
 * POST /api/patient-auth/verify-otp
 */
export const patientVerifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: 'Email and OTP code are required'
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const patient = await User.findOne({
            email: normalizedEmail,
            role: 'PATIENT'
        });

        if (!patient || !patient.forgotPasswordSecret) {
            return res.status(400).json({
                success: false,
                message: 'Invalid verification request. Please request a new code.'
            });
        }

        const now = new Date();

        // Check lockouts
        if (patient.otpLockoutUntil && patient.otpLockoutUntil > now) {
            const minutesLeft = Math.ceil((patient.otpLockoutUntil - now) / 60000);
            return res.status(403).json({
                success: false,
                message: `Account verification is locked. Try again in ${minutesLeft} minute(s).`
            });
        }

        // Check if TOTP request window expired
        if (patient.forgotPasswordSecretExpiry && patient.forgotPasswordSecretExpiry < now) {
            return res.status(400).json({
                success: false,
                message: 'Verification code window has expired. Please request a new code.'
            });
        }

        // Verify the dynamic code
        const isValid = verifyTOTP(patient.forgotPasswordSecret, otp);

        if (!isValid) {
            const attempts = (patient.otpAttempts || 0) + 1;
            patient.otpAttempts = attempts;

            if (attempts >= 3) {
                patient.otpLockoutUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 mins lockout
                patient.otpAttempts = 0; // Reset counter for after lockout
                await patient.save();
                return res.status(403).json({
                    success: false,
                    message: 'Too many incorrect attempts. Verification locked for 15 minutes.'
                });
            }

            await patient.save();
            const attemptsLeft = 3 - attempts;
            return res.status(400).json({
                success: false,
                message: `Incorrect code. You have ${attemptsLeft} attempt(s) remaining before lockout.`
            });
        }

        // Successful verification - open gate
        patient.isOTPVerified = true;
        patient.otpAttempts = 0;
        patient.otpLockoutUntil = undefined;
        await patient.save();

        res.status(200).json({
            success: true,
            message: 'Verification successful. You can now reset your password.'
        });

    } catch (error) {
        console.error('Patient verify OTP error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Reset patient password (unlocked only if OTP is verified)
 * POST /api/patient-auth/reset-password
 */
export const patientResetPassword = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required'
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        // Check password strength
        const { isValid, errors } = validatePasswordStrength(password);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: `Weak password: ${errors.join(', ')}`
            });
        }

        // Find patient by email and ensure OTP is verified
        const patient = await User.findOne({
            email: normalizedEmail,
            role: 'PATIENT'
        });

        if (!patient || !patient.isOTPVerified) {
            return res.status(400).json({
                success: false,
                message: 'Unauthorized password reset request. Please verify OTP first.'
            });
        }

        // Verify request expiry
        if (patient.forgotPasswordSecretExpiry && patient.forgotPasswordSecretExpiry < new Date()) {
            return res.status(400).json({
                success: false,
                message: 'Password reset window has expired. Please request a new code.'
            });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Update password and reset secure fields
        patient.password = hashedPassword;
        patient.forgotPasswordSecret = undefined;
        patient.forgotPasswordSecretExpiry = undefined;
        patient.isOTPVerified = false;
        patient.otpAttempts = 0;

        if (patient.authProvider === 'google') {
            patient.authProvider = 'local';
        }

        await patient.save();

        res.status(200).json({
            success: true,
            message: 'Password has been reset successfully. You can now log in.'
        });

    } catch (error) {
        console.error('Patient reset password error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};
