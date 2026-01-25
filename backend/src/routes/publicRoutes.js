import express from 'express';
import { trackToken } from '../controllers/queue/publicTrackingController.js';

const router = express.Router();

// Public tracking route - NO AUTHENTICATION REQUIRED
// GET /api/track/:slug - Get token status by tracking slug
router.get('/:slug', trackToken);

export default router;
