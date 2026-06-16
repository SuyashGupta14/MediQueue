import User from '../../models/userModel.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { validatePasswordStrength } from '../../utils/passwordValidator.js';
import { sendPatientVerificationEmail } from '../../services/email/emailService.js';

// ─────────────────────────────────────────────────────────────────────────────
// Helper: build JWT and set httpOnly cookie (same pattern as loginController)
// ─────────────────────────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/patient-auth/signup
// ─────────────────────────────────────────────────────────────────────────────
export const patientSignup = async (req, res) => {
    try {
        const { name, username, email, phone, password } = req.body;
        const displayName = name || username;

        // Basic validation
        if (!displayName || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide name, email, and password'
            });
        }

        // Password strength (reuse existing validator)
        const { isValid, errors } = validatePasswordStrength(password);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: `Weak password: ${errors.join(', ')}`
            });
        }

        // Duplicate email check
        const existing = await User.findOne({ email: email.toLowerCase().trim() });
        if (existing) {
            return res.status(400).json({
                success: false,
                message: 'An account with this email already exists'
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Email verification token — expires in 24 hours
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

        // Create patient user
        // clinicId is null for patients — they're not tied to any clinic
        const patient = new User({
            username:          displayName.trim(),
            email:             email.toLowerCase().trim(),
            phone:             phone || null,
            password:          hashedPassword,
            role:              'PATIENT',
            clinicId:          null,
            isVerified:        false,
            isFirstLogin:      false,
            verifyToken:       verificationToken,
            verifyTokenExpiry: verificationTokenExpiry,
            status:            'PENDING'           // active once email verified
        });

        await patient.save();

        // Send verification email pointing to patient portal
        const emailResult = await sendPatientVerificationEmail(
            email,
            verificationToken,
            displayName.trim()
        );
        if (!emailResult.success) {
            console.warn('⚠️  Patient verification email failed:', emailResult.error);
        }

        res.status(201).json({
            success: true,
            message: 'Account created! Please check your email to verify your account.',
            data: {
                email: patient.email,
                // Expose token in dev so you can test without email
                verificationToken: process.env.NODE_ENV === 'development'
                    ? verificationToken
                    : undefined
            }
        });

    } catch (error) {
        console.error('Patient signup error:', error);
        res.status(500).json({ success: false, message: 'Signup failed. Please try again.' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/patient-auth/verify/:token
// ─────────────────────────────────────────────────────────────────────────────
export const patientVerifyEmail = async (req, res) => {
    try {
        const { token } = req.params;

        const patient = await User.findOne({
            verifyToken:       token,
            verifyTokenExpiry: { $gt: Date.now() },
            role:              'PATIENT'
        });

        if (!patient) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired verification link. Please sign up again.'
            });
        }

        // Mark verified and activate
        patient.isVerified        = true;
        patient.status            = 'ACTIVE';
        patient.verifyToken       = undefined;
        patient.verifyTokenExpiry = undefined;
        await patient.save();

        res.status(200).json({
            success: true,
            message: 'Email verified! You can now log in.'
        });

    } catch (error) {
        console.error('Patient email verification error:', error);
        res.status(500).json({ success: false, message: 'Verification failed.' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/patient-auth/login
// ─────────────────────────────────────────────────────────────────────────────
export const patientLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password'
            });
        }

        // Find patient specifically — prevents clinic staff from logging in here
        const patient = await User.findOne({
            email: email.toLowerCase().trim(),
            role:  'PATIENT'
        });

        if (!patient) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Password check
        const validPassword = await bcrypt.compare(password, patient.password);
        if (!validPassword) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Must verify email before login
        if (!patient.isVerified) {
            return res.status(403).json({
                success: false,
                message: 'Please verify your email first. Check your inbox for the verification link.'
            });
        }

        // Account active check
        if (patient.status !== 'ACTIVE') {
            return res.status(403).json({
                success: false,
                message: 'Your account is not active. Please contact support.'
            });
        }

        const token = issuePatientCookie(res, patient);

        res.status(200).json({
            success: true,
            message: 'Login successful',
            accessToken: token,
            user: {
                id:       patient._id,
                name:     patient.username,
                email:    patient.email,
                phone:    patient.phone,
                role:     patient.role
            }
        });

    } catch (error) {
        console.error('Patient login error:', error);
        res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/patient-auth/logout
// ─────────────────────────────────────────────────────────────────────────────
export const patientLogout = async (req, res) => {
    res.clearCookie('patient_token', {
        httpOnly: true,
        secure:   process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
    });
    res.status(200).json({ success: true, message: 'Logged out successfully' });
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/patient-auth/me   (requires verifyPatient middleware)
// ─────────────────────────────────────────────────────────────────────────────
export const getPatientProfile = async (req, res) => {
    try {
        const patient = await User.findById(req.user.id).select('-password -verifyToken -verifyTokenExpiry');
        if (!patient) {
            return res.status(404).json({ success: false, message: 'Patient not found' });
        }
        res.status(200).json({
            success: true,
            user: {
                id:    patient._id,
                name:  patient.username,
                email: patient.email,
                phone: patient.phone,
                role:  patient.role
            }
        });
    } catch (error) {
        console.error('Get patient profile error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch profile' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/patient-auth/profile   (requires verifyPatient middleware)
// ─────────────────────────────────────────────────────────────────────────────
export const updatePatientProfile = async (req, res) => {
    try {
        const { name, phone } = req.body;

        const updated = await User.findByIdAndUpdate(
            req.user.id,
            {
                ...(name  && { username: name.trim() }),
                ...(phone && { phone: phone.trim() })
            },
            { new: true, runValidators: true }
        ).select('-password -verifyToken -verifyTokenExpiry');

        if (!updated) {
            return res.status(404).json({ success: false, message: 'Patient not found' });
        }

        res.status(200).json({
            success: true,
            message: 'Profile updated',
            user: {
                id:    updated._id,
                name:  updated.username,
                email: updated.email,
                phone: updated.phone
            }
        });
    } catch (error) {
        console.error('Update patient profile error:', error);
        res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
};
