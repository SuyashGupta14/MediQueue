// backend/src/routes/analyticsRoutes.js

import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/roleAuth.js';
import { ROLES } from '../utils/roles.js';
import { getClinicAnalytics } from '../controllers/analytics/analyticsController.js';

const router = express.Router();

// Get aggregated analytics for the clinic dashboard
// Secured to authenticated users with the CLINIC_OWNER role
router.get('/dashboard', verifyToken, authorizeRoles(ROLES.CLINIC_OWNER), getClinicAnalytics);

export default router;
