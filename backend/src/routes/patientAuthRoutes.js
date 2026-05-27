import express from 'express';
import {
    patientSignup,
    patientVerifyEmail,
    patientLogin,
    patientLogout,
    getPatientProfile,
    updatePatientProfile
} from '../controllers/auth/patientAuthController.js';
import { verifyPatient } from '../middlewares/patientAuth.js';
import { loginRateLimiter, signupRateLimiter } from '../middlewares/rateLimiter.js';

const router = express.Router();

// ─── Public ───────────────────────────────────────────────────────────────────
router.post('/signup',          signupRateLimiter, patientSignup);
router.get('/verify/:token',    patientVerifyEmail);
router.post('/login',           loginRateLimiter,  patientLogin);
router.get('/logout',           patientLogout);

// ─── Protected (patient must be logged in) ────────────────────────────────────
router.get('/me',               verifyPatient, getPatientProfile);
router.put('/profile',          verifyPatient, updatePatientProfile);

export default router;
