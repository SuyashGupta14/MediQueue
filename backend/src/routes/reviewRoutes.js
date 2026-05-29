import express from 'express';
import { submitReview } from '../controllers/discovery/reviewController.js';

const router = express.Router();

// POST /api/reviews — submit review via tracking slug (no auth — slug is proof of visit)
router.post('/', submitReview);

export default router;
