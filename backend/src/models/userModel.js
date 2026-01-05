import mongoose from 'mongoose';
import { ROLES, DEFAULT_ROLE } from '../utils/roles.js';

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Please provide a username'],
        unique: true,
    },
    email: {
        type: String,
        required: [true, 'Please provide an email'],
        unique: true,
        lowercase: true,
    },
    password: {
        type: String,
        required: [true, 'Please provide a password'],
        minlength: 6
    },
    role: {
        type: String,
        enum: Object.values(ROLES),
        default: DEFAULT_ROLE
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    forgotPasswordToken: String,
    forgotPasswordTokenExpiry: Date,
    verifyToken: String,
    verifyTokenExpiry: Date,
    // Consultation metrics (for doctors)
    averageConsultationMinutes: {
        type: Number,
        default: 10,
        min: 0
    },
    totalConsultations: {
        type: Number,
        default: 0,
        min: 0
    }
}, {
    timestamps: true
});

const User = mongoose.model('User', userSchema);
export default User;