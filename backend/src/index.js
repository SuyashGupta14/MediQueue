import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { connectDB } from './config/dbConfig.js';
import { connectRedis } from './config/redisConfig.js';
import { initializeSocket } from './services/socket/socketService.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import receptionistRoutes from './routes/receptionistRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import { startTokenCleanupJob } from './jobs/tokenCleanupJob.js';
import { startSubscriptionExpiryJob } from './jobs/subscriptionExpiryJob.js';
import { startAppointmentExpiryJob } from './jobs/appointmentExpiryJob.js';
// Phase 2 — Patient Discovery Platform
import patientAuthRoutes from './routes/patientAuthRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import clinicDiscoveryRoutes from './routes/clinicDiscoveryRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import appointmentRequestRoutes from './routes/appointmentRequestRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import helmet from 'helmet';
import { apiRateLimiter } from './middlewares/rateLimiter.js';

dotenv.config();

// Startup Environment Validation
const criticalEnvVars = ['MONGO_URI', 'TOKEN_SECRET'];
const missingCritical = criticalEnvVars.filter(ev => !process.env[ev]);

if (missingCritical.length > 0) {
    console.error(`\n❌ FATAL: Missing critical environment variables: ${missingCritical.join(', ')}`);
    console.error('The application cannot boot up. Please define these variables in your .env configuration.\n');
    process.exit(1);
}

const optionalConfigs = {
    REDIS_URL: 'Redis URL (caching disabled, falling back to MongoDB)',
    GOOGLE_CLIENT_ID: 'Google Client ID (Google OAuth will be disabled)',
    RAZORPAY_KEY_ID: 'Razorpay Key ID (payments and subscription orders will fail)',
    SMTP_USER: 'SMTP Email Username (emails will operate in Simulated Log-Only mode)'
};

console.log('\n⚙️  Verifying environment variables:');
Object.entries(optionalConfigs).forEach(([envVar, description]) => {
    if (!process.env[envVar]) {
        console.warn(`⚠️  Warning: [${envVar}] is missing. ${description}.`);
    } else {
        console.log(`✅ [${envVar}] is successfully configured.`);
    }
});
console.log('');

const app = express();

// Trust the reverse proxy (required for Railway & express-rate-limit)
app.set('trust proxy', 1);
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

connectDB();
connectRedis();
startTokenCleanupJob();
startSubscriptionExpiryJob();
startAppointmentExpiryJob();

const io = initializeSocket(httpServer);

// Allow both clinic portal and patient portal origins
const allowedOrigins = [
    process.env.FRONTEND_URL        || 'http://localhost:5173',
    process.env.PATIENT_PORTAL_URL  || 'http://localhost:5174'
];
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (curl, Postman, server-to-server)
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error(`CORS: origin ${origin} not allowed`));
        }
    },
    credentials: true,
}));
// Secure HTTP headers
app.use(helmet());

// Webhook route MUST come before express.json() — it needs the raw body
// for Razorpay HMAC signature verification
app.use('/api/webhooks', webhookRoutes);

// Apply global rate limiting to all API endpoints except webhooks
app.use('/api', apiRateLimiter);

app.use(express.json());
app.use(cookieParser());

app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        socketio: io.engine.clientsCount,
    });
});

app.use('/api/users', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/receptionist', receptionistRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/patient', patientRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/track', publicRoutes);
// Phase 2 — Patient Discovery Platform
app.use('/api/patient-auth', patientAuthRoutes);
app.use('/api/discover', clinicDiscoveryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/appointments', appointmentRequestRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/analytics', analyticsRoutes);

app.get('/', (req, res) => {
    res.json({ message: 'MediQueue API is running!' });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, message: 'Internal server error' });
});

httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log('Socket.io ready for real-time connections');
});