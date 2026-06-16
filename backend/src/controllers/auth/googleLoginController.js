import { OAuth2Client } from 'google-auth-library';
import User from '../../models/userModel.js';
import Clinic from '../../models/clinicModel.js';
import jwt from 'jsonwebtoken';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export const googleLogin = async (req, res) => {
    try {
        const { idToken } = req.body;

        if (!idToken) {
            return res.status(400).json({
                success: false,
                message: 'ID Token is required'
            });
        }

        // Verify the Google ID Token
        const ticket = await client.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();
        if (!payload) {
            return res.status(400).json({
                success: false,
                message: 'Invalid token payload'
            });
        }

        const { email, name, sub: googleId } = payload;
        const normalizedEmail = email.toLowerCase().trim();

        // Check if user exists by email
        let user = await User.findOne({ email: normalizedEmail });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'No account found with this email. Please sign up your clinic first.'
            });
        }

        // Check if user is INACTIVE
        if (user.status === 'INACTIVE') {
            return res.status(403).json({
                success: false,
                message: 'Your account has been deactivated by the clinic owner.'
            });
        }

        // Check if clinic is suspended
        if (user.clinicId) {
            const clinic = await Clinic.findById(user.clinicId);
            if (clinic && !clinic.isActive) {
                return res.status(403).json({
                    success: false,
                    message: 'Your clinic has been suspended. Please contact support.'
                });
            }
        }

        // Link Google ID if not already linked
        let updated = false;
        if (!user.googleId) {
            user.googleId = googleId;
            updated = true;
        }
        if (user.authProvider !== 'google') {
            user.authProvider = 'google';
            updated = true;
        }
        // Google OAuth verification counts as email verification
        if (!user.isVerified) {
            user.isVerified = true;
            user.status = 'ACTIVE';
            updated = true;
        }

        if (updated) {
            await user.save();
        }

        // Create JWT token
        const tokenData = {
            id: user._id,
            email: user.email,
            username: user.username,
            role: user.role,
            clinicId: user.clinicId
        };

        const token = jwt.sign(tokenData, process.env.TOKEN_SECRET, {
            expiresIn: '1d'
        });

        // Set httpOnly cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });

        res.status(200).json({
            success: true,
            message: 'Google login successful',
            accessToken: token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                isFirstLogin: user.isFirstLogin
            }
        });

    } catch (error) {
        console.error('Google login error:', error);
        res.status(500).json({
            success: false,
            message: 'Google authentication failed',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};
