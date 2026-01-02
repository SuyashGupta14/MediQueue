import { ROLES } from '../utils/roles.js';

// Middleware to authorize users based on their roles
export const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        try {
            const userRole = req.user.role;

            if (!userRole) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. User role not found.'
                });
            }

            if (!allowedRoles.includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Insufficient permissions.'
                });
            }

            next();
        } catch (error) {
            console.error('Role authorization error:', error);
            return res.status(500).json({
                success: false,
                message: 'Internal Server Error'
            });
        }
    };
};