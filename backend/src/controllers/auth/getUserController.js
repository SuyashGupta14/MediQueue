import User from '../../models/userModel.js';

export const getUserProfile = async (req, res) => {
    try {
        const userId = req.user.id; // From auth middleware

        const user = await User.findById(userId).select('-password');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'User fetched successfully',
            user: user
        });

    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal Server Error'
        });
    }
};