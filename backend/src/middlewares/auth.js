import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';
import Clinic from '../models/clinicModel.js';

export const verifyToken = async (req, res, next) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.'
            });
        }

        const decoded = jwt.verify(token, process.env.TOKEN_SECRET);
        
        // Reject patient tokens — patients must use patient-specific routes
        if (decoded.role === 'PATIENT') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. This portal is for clinic staff only.'
            });
        }

        // Fetch the user from the database to ensure they haven't been deleted or deactivated
        const user = await User.findById(decoded.id);
        
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Account no longer exists'
            });
        }

        if (user.status === 'INACTIVE') {
            return res.status(403).json({
                success: false,
                message: 'Your account has been deactivated by the clinic owner'
            });
        }

        if (user.clinicId) {
            const clinic = await Clinic.findById(user.clinicId);
            if (clinic && !clinic.isActive) {
                return res.status(403).json({
                    success: false,
                    message: 'Your clinic has been suspended. Please contact support.'
                });
            }
        }

        req.user = decoded;
        next();

    } catch (error) {
        console.error('Token verification error:', error);
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
};