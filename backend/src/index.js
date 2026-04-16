import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { connectDB } from './config/dbConfig.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import receptionistRoutes from './routes/receptionistRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import { startTokenCleanupJob } from './jobs/tokenCleanupJob.js';


dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

startTokenCleanupJob();
// Middleware
app.use(cors({
    origin: 'http://localhost:5173', // Vite default port
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Routes
app.use('/api/users', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/receptionist', receptionistRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/patient', patientRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/track', publicRoutes); // Public tracking - no auth
// Test route
app.get('/', (req, res) => {
    res.json({ message: 'MERN Auth API is running!' });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});