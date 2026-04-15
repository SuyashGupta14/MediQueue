import express from 'express';
import { login } from '../controllers/auth/loginController.js';
import { logout } from '../controllers/auth/logoutController.js';
import { getUserProfile } from '../controllers/auth/getUserController.js';
import { verifyToken } from '../middlewares/auth.js';
import { clinicSignup, verifyEmail } from '../controllers/auth/clinicSignupController.js';
import { changePassword } from '../controllers/auth/changePasswordController.js';
import { loginRateLimiter, signupRateLimiter } from '../middlewares/rateLimiter.js'

const router = express.Router();

// Public routes
router.post('/login', loginRateLimiter, login);
router.get('/logout', logout);

// Clinic owner signup
router.post('/clinic/signup', signupRateLimiter, clinicSignup);
router.get('/verify/:token', verifyEmail);

// Protected routes
router.get('/me', verifyToken, getUserProfile);

// Change password (requires authentication)
router.post('/change-password', verifyToken, changePassword);

export default router;