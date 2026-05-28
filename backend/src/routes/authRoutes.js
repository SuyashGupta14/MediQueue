import express from 'express';
import { login } from '../controllers/auth/loginController.js';
import { logout } from '../controllers/auth/logoutController.js';
import { getUserProfile } from '../controllers/auth/getUserController.js';
import { verifyToken } from '../middlewares/auth.js';
import { clinicSignup, verifyEmail } from '../controllers/auth/clinicSignupController.js';
import { changePassword } from '../controllers/auth/changePasswordController.js';
import { googleLogin } from '../controllers/auth/googleLoginController.js';
import { forgotPassword, verifyOTP, resetPassword } from '../controllers/auth/forgotPasswordController.js';
import { loginRateLimiter, signupRateLimiter } from '../middlewares/rateLimiter.js'

const router = express.Router();

// Public routes
router.post('/login', loginRateLimiter, login);
router.get('/logout', logout);
router.post('/google-login', googleLogin);
router.post('/forgot-password', forgotPassword);
router.post('/verify-otp', verifyOTP);
router.post('/reset-password', resetPassword);

// Clinic owner signup
router.post('/clinic/signup', signupRateLimiter, clinicSignup);
router.get('/verify/:token', verifyEmail);

// Protected routes
router.get('/me', verifyToken, getUserProfile);

// Change password (requires authentication)
router.post('/change-password', verifyToken, changePassword);

export default router;