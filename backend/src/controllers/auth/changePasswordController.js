import User from '../../models/userModel.js';
import bcrypt from 'bcryptjs';
import { validatePasswordStrength } from '../../utils/passwordValidator.js';

/**
 * Change password (for first login or general password change)
 * POST /api/auth/change-password
 * 
 * Body: { currentPassword, newPassword }
 */
export const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user.id;

        // Validation
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Current password and new password are required'
            });
        }

        // Password strength validation
        const { isValid, errors } = validatePasswordStrength(newPassword);
        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: `Weak password: ${errors.join(', ')}`
            });
        }


        // Find user
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Verify current password
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        // Update password and first login status
        user.password = hashedPassword;
        user.isFirstLogin = false;
        user.status = 'ACTIVE'; // Activate user after password change
        await user.save();

        res.json({
            success: true,
            message: 'Password changed successfully'
        });

    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to change password'
        });
    }
};