import express from 'express';
import { signup } from '../controllers/auth/signupController.js';
import { login } from '../controllers/auth/loginController.js';
import { logout } from '../controllers/auth/logoutController.js';
import { getUserProfile } from '../controllers/auth/getUserController.js';
import { verifyToken } from '../middlewares/auth.js';

const router = express.Router();

// Public routes
router.post('/signup', signup);
router.post('/login', login);
router.get('/logout', logout);

// Protected routes
router.get('/me', verifyToken, getUserProfile);

export default router;