import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';
import { startConsultation } from '../controllers/tokens/startConsultationController.js';
import { endConsultation } from '../controllers/tokens/endConsultationController.js';
import { cancelToken } from '../controllers/tokens/cancelTokenController.js';
import { getDoctorQueueToday } from '../controllers/queue/doctorQueueController.js';

const router = express.Router();

// All doctor routes require authentication and DOCTOR role
router.use(verifyToken);
router.use(authorizeRoles(ROLES.DOCTOR));

// Sample doctor route
router.get('/dashboard', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Welcome to Doctor Dashboard',
        data: {
            role: req.user.role,
            features: ['View Patients', 'Medical Records', 'Consultations']
        }
    });
});

// Queue View Routes (Read-only)
// Get today's queue: in-progress, waiting, and completed tokens
router.get('/queue/today', getDoctorQueueToday);

// Queue Management Routes
// Start consultation: Mark token as IN_PROGRESS and set actualStartTime
router.post('/tokens/:tokenId/start', startConsultation);

// End consultation: Mark current token as COMPLETED and promote next WAITING token
router.post('/tokens/:tokenId/end', endConsultation);

// Cancel token: Mark WAITING token as CANCELLED and recalculate queue times
router.patch('/tokens/:tokenId/cancel', cancelToken);

export default router;