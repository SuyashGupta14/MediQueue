import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';

const router = express.Router();

// All receptionist routes require authentication and RECEPTIONIST role
router.use(verifyToken);
router.use(authorizeRoles(ROLES.RECEPTIONIST));

// Sample receptionist route
router.get('/dashboard', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Welcome to Receptionist Dashboard',
        data: {
            role: req.user.role,
            features: ['Manage Appointments', 'Patient Check-in', 'Queue Management']
        }
    });
});

export default router;