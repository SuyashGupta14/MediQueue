import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';

const router = express.Router();

// All patient routes require authentication and PATIENT role
router.use(verifyToken);
router.use(authorizeRoles(ROLES.PATIENT));

// Sample patient route (read-only)
router.get('/dashboard', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Welcome to Patient Dashboard',
        data: {
            role: req.user.role,
            features: ['View Appointments', 'Medical History', 'Profile']
        }
    });
});

export default router;