import { OAuth2Client } from 'google-auth-library';
import User from '../../models/userModel.js';
import jwt from 'jsonwebtoken';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const issuePatientCookie = (res, user) => {
    const tokenData = {
        id:    user._id,
        email: user.email,
        role:  user.role,           // always 'PATIENT'
        username: user.username
    };

    const token = jwt.sign(tokenData, process.env.TOKEN_SECRET, { expiresIn: '7d' });

    res.cookie('patient_token', token, {
        httpOnly: true,
        secure:   process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge:   7 * 24 * 60 * 60 * 1000   // 7 days
    });

    return token;
};

export const patientGoogleLogin = async (req, res) => {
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

        if (user) {
            // Check if this user is a PATIENT. If it's a clinic owner or staff, reject Google Patient Login.
            if (user.role !== 'PATIENT') {
                return res.status(403).json({
                    success: false,
                    message: 'This email is registered under a clinic staff account. Please use the clinic portal login.'
                });
            }

            // Check status
            if (user.status !== 'ACTIVE' && user.status !== 'PENDING') {
                return res.status(403).json({
                    success: false,
                    message: 'Your account is inactive. Please contact support.'
                });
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
            if (!user.isVerified) {
                user.isVerified = true;
                user.status = 'ACTIVE';
                updated = true;
            }

            if (updated) {
                await user.save();
            }
        } else {
            // Auto-register new PATIENT
            user = new User({
                username: name || normalizedEmail.split('@')[0],
                email: normalizedEmail,
                role: 'PATIENT',
                authProvider: 'google',
                googleId,
                isVerified: true,
                isFirstLogin: false,
                status: 'ACTIVE',
                clinicId: null
            });
            await user.save();
        }

        const token = issuePatientCookie(res, user);

        res.status(200).json({
            success: true,
            message: 'Google login successful',
            accessToken: token,
            user: {
                id:       user._id,
                name:     user.username,
                email:    user.email,
                phone:    user.phone,
                role:     user.role
            }
        });

    } catch (error) {
        console.error('Patient Google login error:', error);
        res.status(500).json({
            success: false,
            message: 'Google authentication failed',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};
