import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';
import { createToken } from '../controllers/tokens/createTokenController.js';
import { getUsersByRole } from '../controllers/users/getUsersByRoleController.js';

const router = express.Router();

// All admin routes require authentication and ADMIN role
router.use(verifyToken);
router.use(authorizeRoles(ROLES.ADMIN));

// Sample admin route
router.get('/dashboard', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Welcome to Admin Dashboard',
        data: {
            role: req.user.role,
            features: ['Manage Users', 'System Settings', 'Reports']
        }
    });
});

// User Management Routes
// Get users by role (admins can get any role)
router.get('/users', getUsersByRole);

// Token Management Routes
// Create token: Add patient to doctor's queue
router.post('/tokens', createToken);

export default router;