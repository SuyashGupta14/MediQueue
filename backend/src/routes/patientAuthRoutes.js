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
import { patientGoogleLogin } from '../controllers/auth/patientGoogleLoginController.js';
import { patientForgotPassword, patientVerifyOTP, patientResetPassword } from '../controllers/auth/patientForgotPasswordController.js';

const router = express.Router();

// ─── Public ───────────────────────────────────────────────────────────────────
router.post('/signup',          signupRateLimiter, patientSignup);
router.get('/verify/:token',    patientVerifyEmail);
router.post('/login',           loginRateLimiter,  patientLogin);
router.get('/logout',           patientLogout);
router.post('/google-login',    patientGoogleLogin);
router.post('/forgot-password', patientForgotPassword);
router.post('/verify-otp',      patientVerifyOTP);
router.post('/reset-password',  patientResetPassword);

// ─── Protected (patient must be logged in) ────────────────────────────────────
router.get('/me',               verifyPatient, getPatientProfile);
router.put('/profile',          verifyPatient, updatePatientProfile);

export default router;
