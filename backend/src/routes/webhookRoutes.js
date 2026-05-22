import express from 'express';
import { handleRazorpayWebhook } from '../controllers/subscription/webhookController.js';

const router = express.Router();

/**
 * Razorpay Webhook Route
 * 
 * IMPORTANT: This route uses express.raw() instead of express.json()
 * because Razorpay signature verification requires the raw request body
 * (as a Buffer). If we parse it as JSON first, the signature won't match.
 * 
 * This route has NO auth middleware — Razorpay can't send our JWT tokens.
 * Instead, we verify authenticity using HMAC signature (webhook secret).
 */
router.post(
    '/razorpay',
    express.raw({ type: 'application/json' }),
    handleRazorpayWebhook
);

export default router;
