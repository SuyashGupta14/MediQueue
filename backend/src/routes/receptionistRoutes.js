import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';
import { createToken } from '../controllers/tokens/createTokenController.js';
import { cancelToken } from '../controllers/tokens/cancelTokenController.js';
import { getReceptionistQueue } from '../controllers/queue/receptionistQueueController.js';
import { getUsersByRole } from '../controllers/users/getUsersByRoleController.js';
import {
    getClinicRequests,
    approveRequest,
    rejectRequest,
    createTokenFromRequest,
} from '../controllers/discovery/appointmentRequestController.js';
import { checkTokenLimits } from '../middlewares/checkSubscriptionLimits.js';

import {
    reorderQueue,
    resetQueueOrder
} from '../controllers/queue/queueShuffleController.js';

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

// User Management Routes
// Get users by role (receptionists can get doctors and patients)
router.get('/users', getUsersByRole);

// Queue View Routes (Read-only)
// Get full queue for a specific doctor and date: grouped by status
router.get('/queue', getReceptionistQueue);
router.patch('/queue/reorder', reorderQueue);
router.patch('/queue/reset-order', resetQueueOrder);

// Token Management Routes
// Create token: Add patient to doctor's queue
router.post('/tokens', checkTokenLimits, createToken);

// Cancel token: Receptionist can cancel any WAITING token
router.patch('/tokens/:tokenId/cancel', cancelToken);
// ─── Phase 2: Appointment Requests ──────────────────────────────────────────
router.get('/appointment-requests', getClinicRequests);
router.patch('/appointment-requests/:id/approve', approveRequest);
router.patch('/appointment-requests/:id/reject', rejectRequest);
router.patch('/appointment-requests/:id/create-token', checkTokenLimits, createTokenFromRequest);

export default router;