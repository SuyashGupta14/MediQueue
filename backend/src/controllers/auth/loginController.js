import User from '../../models/userModel.js';
import Clinic from '../../models/clinicModel.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password'
            });
        }

        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Verify password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Check if email is verified (skip for ADMIN users)
        if (user.role !== 'ADMIN' && !user.isVerified) {
            return res.status(403).json({
                success: false,
                message: 'Please verify your email before logging in. Check your inbox for the verification link.'
            });
        }

        // Check if user is INACTIVE
        if (user.status === 'INACTIVE') {
            return res.status(403).json({
                success: false,
                message: 'Your account has been deactivated by the clinic owner. Please contact them for access.'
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

        // Create token
        const tokenData = {
            id: user._id,
            email: user.email,
            username: user.username,
            role: user.role,
            clinicId: user.clinicId // Include clinicId for staff users
        };

        const token = jwt.sign(tokenData, process.env.TOKEN_SECRET, {
            expiresIn: '1d'
        });

        // Set cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });

        res.status(200).json({
            success: true,
            message: 'Login successful',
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
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal Server Error'
        });
    }
};