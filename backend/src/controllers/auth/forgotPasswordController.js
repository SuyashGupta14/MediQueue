import bcrypt from 'bcryptjs';
import User from '../../models/userModel.js';
import { sendResetPasswordEmail } from '../../services/email/emailService.js';
import { validatePasswordStrength } from '../../utils/passwordValidator.js';
import { generateSecret, generateTOTP, verifyTOTP } from '../../utils/totp.js';

/**
 * Request TOTP password reset code (gated by CSPRNG generator and request limits)
 * POST /api/users/forgot-password
 */
export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email address is required'
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        // Find user (exclude PATIENT role from clinic reset)
        const user = await User.findOne({ 
            email: normalizedEmail,
            role: { $ne: 'PATIENT' }
        });

        if (!user) {
            // Return success to avoid email enumeration
            return res.status(200).json({
                success: true,
                message: 'If that email address is registered, we have sent a 6-digit verification code.'
            });
        }

        // If user logged in using Google OAuth exclusively, prevent password reset
        if (user.authProvider === 'google' && !user.password) {
            return res.status(400).json({
                success: false,
                message: 'This account uses Google Login. Please sign in using Google.'
            });
        }

        const now = new Date();

        // 1. Lockout Check
        if (user.otpLockoutUntil && user.otpLockoutUntil > now) {
            const minutesLeft = Math.ceil((user.otpLockoutUntil - now) / 60000);
            return res.status(429).json({
                success: false,
                message: `Too many failed attempts. Try again in ${minutesLeft} minute(s).`
            });
        }

        // 2. Throttling: Min 60 seconds between requests
        if (user.otpRequestLastAt && (now - user.otpRequestLastAt) < 60000) {
            const secondsLeft = Math.ceil((60000 - (now - user.otpRequestLastAt)) / 1000);
            return res.status(429).json({
                success: false,
                message: `Please wait ${secondsLeft} second(s) before requesting another code.`
            });
        }

        // 3. Rate limiting: Max 5 requests per hour
        let requestCount = user.otpRequestCount || 0;
        let lastRequestAt = user.otpRequestLastAt;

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

        user.forgotPasswordSecret = secret;
        user.forgotPasswordSecretExpiry = expiry;
        user.isOTPVerified = false; // Reset verification gate
        user.otpAttempts = 0; // Clear attempts
        user.otpRequestCount = requestCount + 1;
        user.otpRequestLastAt = now;
        await user.save();

        // Calculate current TOTP code using the shared secret
        const totpCode = generateTOTP(secret);

        // Send reset email
        const emailResult = await sendResetPasswordEmail(
            normalizedEmail,
            totpCode,
            user.username
        );

        if (!emailResult.success) {
            console.error('Failed to send forgot password email:', emailResult.error);
            return res.status(500).json({
                success: false,
                message: 'Failed to send password reset email. Please try again later.'
            });
        }

        res.status(200).json({
            success: true,
            message: 'If that email address is registered, we have sent a 6-digit verification code.',
            // Return OTP in dev to test without real email sending
            otp: process.env.NODE_ENV === 'development' ? totpCode : undefined
        });

    } catch (error) {
        console.error('Forgot password request error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Verify OTP code
 * POST /api/users/verify-otp
 */
export const verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: 'Email and OTP code are required'
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const user = await User.findOne({
            email: normalizedEmail,
            role: { $ne: 'PATIENT' }
        });

        if (!user || !user.forgotPasswordSecret) {
            return res.status(400).json({
                success: false,
                message: 'Invalid verification request. Please request a new code.'
            });
        }

        const now = new Date();

        // Check lockouts
        if (user.otpLockoutUntil && user.otpLockoutUntil > now) {
            const minutesLeft = Math.ceil((user.otpLockoutUntil - now) / 60000);
            return res.status(403).json({
                success: false,
                message: `Account verification is locked. Try again in ${minutesLeft} minute(s).`
            });
        }

        // Check if TOTP request window expired
        if (user.forgotPasswordSecretExpiry && user.forgotPasswordSecretExpiry < now) {
            return res.status(400).json({
                success: false,
                message: 'Verification code window has expired. Please request a new code.'
            });
        }

        // Verify the dynamic code
        const isValid = verifyTOTP(user.forgotPasswordSecret, otp);

        if (!isValid) {
            const attempts = (user.otpAttempts || 0) + 1;
            user.otpAttempts = attempts;

            if (attempts >= 3) {
                user.otpLockoutUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 mins lockout
                user.otpAttempts = 0; // Reset counter for after lockout
                await user.save();
                return res.status(403).json({
                    success: false,
                    message: 'Too many incorrect attempts. Verification locked for 15 minutes.'
                });
            }

            await user.save();
            const attemptsLeft = 3 - attempts;
            return res.status(400).json({
                success: false,
                message: `Incorrect code. You have ${attemptsLeft} attempt(s) remaining before lockout.`
            });
        }

        // Successful verification - open gate
        user.isOTPVerified = true;
        user.otpAttempts = 0;
        user.otpLockoutUntil = undefined;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Verification successful. You can now reset your password.'
        });

    } catch (error) {
        console.error('Verify OTP error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Reset password (unlocked only if OTP is verified)
 * POST /api/users/reset-password
 */
export const resetPassword = async (req, res) => {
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

        // Find user by email and ensure OTP is verified
        const user = await User.findOne({
            email: normalizedEmail,
            role: { $ne: 'PATIENT' }
        });

        if (!user || !user.isOTPVerified) {
            return res.status(400).json({
                success: false,
                message: 'Unauthorized password reset request. Please verify OTP first.'
            });
        }

        // Verify request expiry
        if (user.forgotPasswordSecretExpiry && user.forgotPasswordSecretExpiry < new Date()) {
            return res.status(400).json({
                success: false,
                message: 'Password reset window has expired. Please request a new code.'
            });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Update password and reset secure fields
        user.password = hashedPassword;
        user.forgotPasswordSecret = undefined;
        user.forgotPasswordSecretExpiry = undefined;
        user.isOTPVerified = false;
        user.otpAttempts = 0;

        if (user.authProvider === 'google') {
            user.authProvider = 'local';
        }

        await user.save();

        res.status(200).json({
            success: true,
            message: 'Password has been reset successfully. You can now log in.'
        });

    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};
