import mongoose from 'mongoose';
import { ROLES, DEFAULT_ROLE } from '../utils/roles.js';

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Please provide a username'],
        trim: true,
    },
    email: {
        type: String,
        required: [true, 'Please provide an email'],
        unique: true,
        lowercase: true,
    },
    password: {
        type: String,
        required: [function() { return this.authProvider === 'local'; }, 'Please provide a password'],
        minlength: 6
    },

    // Multi-clinic support
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        default: null  // NULL for ADMIN and standalone PATIENT
    },

    // Is this user the clinic owner (the one who subscribed)
    isClinicOwner: {
        type: Boolean,
        default: false
    },

    // Who created this user (for doctors/receptionists added by clinic owner)
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },

    // For receptionists - which doctors they can manage queue for
    assignedDoctors: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],

    // Account status
    status: {
        type: String,
        enum: ['ACTIVE', 'PENDING', 'INACTIVE'],
        default: 'ACTIVE'
    },

    // Contact phone (required for clinic staff)
    phone: {
        type: String,
        default: null
    },

    // Specialty (for doctors)
    specialty: {
        type: String,
        default: null
    },
    isFirstLogin: {
        type: Boolean,
        default: true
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
    forgotPasswordSecret: Buffer,
    forgotPasswordSecretExpiry: Date,
    isOTPVerified: {
        type: Boolean,
        default: false
    },
    otpAttempts: {
        type: Number,
        default: 0
    },
    otpLockoutUntil: Date,
    otpRequestCount: {
        type: Number,
        default: 0
    },
    otpRequestLastAt: Date,
    verifyToken: String,
    verifyTokenExpiry: Date,
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },
    authProvider: {
        type: String,
        enum: ['local', 'google'],
        default: 'local'
    },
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

// Optimize multi-clinic queries by indexing clinicId and compound roles
userSchema.index({ clinicId: 1 });
userSchema.index({ role: 1, clinicId: 1 });

const User = mongoose.model('User', userSchema);
export default User;