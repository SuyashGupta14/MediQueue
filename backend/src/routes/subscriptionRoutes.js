import express from 'express';
import { verifyToken } from '../middlewares/auth.js';
import {
    getPlans,
    selectPlan,
    createPaymentOrder,
    verifyPayment,
    getPaymentHistory,
    getMyClinic,
    updateClinicInfo,
} from '../controllers/subscription/subscriptionController.js';

const router = express.Router();

// Public
router.get('/plans', getPlans);

// Protected
router.get('/my-clinic', verifyToken, getMyClinic);
router.put('/my-clinic', verifyToken, updateClinicInfo);
router.get('/payments', verifyToken, getPaymentHistory);          // Payment history
router.post('/select', verifyToken, selectPlan);                  // FREE_TRIAL (no payment)
router.post('/create-order', verifyToken, createPaymentOrder);    // BASIC / PREMIUM
router.post('/verify-payment', verifyToken, verifyPayment);       // Verify after checkout

export default router;
