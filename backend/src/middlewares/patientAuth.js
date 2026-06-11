import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';

/**
 * Middleware: verifyPatient
 * Same cookie-based JWT approach as verifyToken in auth.js
 * but additionally enforces role === 'PATIENT'.
 *
 * Use on all patient-portal-only routes.
 */
export const verifyPatient = async (req, res, next) => {
    try {
        const token = req.cookies.patient_token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Please log in.'
            });
        }

        const decoded = jwt.verify(token, process.env.TOKEN_SECRET);

        // Enforce patient role — prevent clinic staff from hitting patient APIs
        if (decoded.role !== 'PATIENT') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Patient account required.'
            });
        }

        // Fetch from DB to catch deactivated / deleted accounts
        const patient = await User.findById(decoded.id).select('-password');

        if (!patient) {
            return res.status(401).json({
                success: false,
                message: 'Account no longer exists.'
            });
        }

        if (patient.status !== 'ACTIVE') {
            return res.status(403).json({
                success: false,
                message: 'Your account is not active. Please contact support.'
            });
        }

        req.user = decoded;   // { id, email, role, username }
        next();

    } catch (error) {
        console.error('Patient token verification error:', error);
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired session. Please log in again.'
        });
    }
};
