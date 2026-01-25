import User from '../../models/userModel.js';
import { ROLES } from '../../utils/roles.js';

export const getUsersByRole = async (req, res) => {
    try {
        const { role } = req.query;

        // If no role specified, return all users (admin only)
        if (!role) {
            // Only admins can get all users
            if (req.user.role !== 'ADMIN') {
                return res.status(403).json({
                    success: false,
                    message: 'Only admins can fetch all users'
                });
            }

            const users = await User.find({})
                .select('-password -forgotPasswordToken -forgotPasswordTokenExpiry -verifyToken -verifyTokenExpiry')
                .sort({ createdAt: -1 }); // Sort by newest first

            return res.status(200).json({
                success: true,
                message: 'All users fetched successfully',
                data: users
            });
        }

        // Validate that role is a valid role
        const validRoles = Object.values(ROLES);
        if (!validRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid role specified'
            });
        }

        // Receptionists can only fetch DOCTOR and PATIENT roles
        // Admins can fetch any role
        if (req.user.role === 'RECEPTIONIST') {
            if (role !== ROLES.DOCTOR && role !== ROLES.PATIENT) {
                return res.status(403).json({
                    success: false,
                    message: 'Receptionists can only fetch doctors and patients'
                });
            }
        }

        // Fetch users by role, excluding password
        const users = await User.find({ role })
            .select('-password -forgotPasswordToken -forgotPasswordTokenExpiry -verifyToken -verifyTokenExpiry')
            .sort({ username: 1 }); // Sort alphabetically by username

        res.status(200).json({
            success: true,
            message: `Users with role ${role} fetched successfully`,
            data: users
        });

    } catch (error) {
        console.error('Get users by role error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal Server Error'
        });
    }
};

