import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';
import { createToken } from '../controllers/tokens/createTokenController.js';
import { getUsersByRole } from '../controllers/users/getUsersByRoleController.js';
import { getDashboardOverview } from '../controllers/admin/dashboardOverviewController.js';
import { getClinicDetailsForAdmin } from '../controllers/admin/clinicDetailsController.js';
import { 
    getClinicDetails, 
    suspendClinic, 
    removeClinic, 
    activateClinic 
} from '../controllers/admin/clinicManagementController.js';
import { editClinicDetails } from '../controllers/admin/editClinicDetailsController.js';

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

// Dashboard overview for admin page
router.get('/dashboard/overview', getDashboardOverview);

// Clinic detail page data for admin (with doctors and analytics)
router.get('/clinics/:clinicId/details', getClinicDetailsForAdmin);

// Clinic Management Routes
// Get simple clinic data
router.get('/clinics/:clinicId', getClinicDetails);

// Edit clinic details (registration info)
router.put('/clinics/:clinicId', editClinicDetails);

// Suspend clinic
router.patch('/clinics/:clinicId/suspend', suspendClinic);

// Remove clinic
router.delete('/clinics/:clinicId', removeClinic);

// Activate clinic (revert suspension)
router.patch('/clinics/:clinicId/activate', activateClinic);

// Token Management Routes
// Create token: Add patient to doctor's queue
router.post('/tokens', createToken);

export default router;