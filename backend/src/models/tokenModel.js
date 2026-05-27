import mongoose from 'mongoose';

// Token status constants
export const TOKEN_STATUS = {
    WAITING: 'WAITING',
    IN_PROGRESS: 'IN_PROGRESS',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED'
};

const tokenSchema = new mongoose.Schema({
    // Core identifiers
    doctorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Doctor ID is required']
    },
    patientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null  // Can be NULL for walk-in patients (use patientInfo instead)
    },

    // Clinic (for multi-tenancy - REQUIRED)
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: [true, 'Clinic ID is required']
    },

    // Patient info (for walk-in patients without account)
    patientInfo: {
        name: { type: String },
        phone: { type: String },
        email: { type: String }
    },

    // Public tracking link (patient can track without login)
    trackingSlug: {
        type: String,
        unique: true,
        sparse: true  // Allow null, only enforce uniqueness on non-null
    },

    trackingLink: {
        type: String,
        default: null
    },

    // Queue position (1 = next, 2 = second, etc.)
    queuePosition: {
        type: Number,
        default: 1
    },

    // Created by (receptionist who created the token)
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Created by is required']
    },

    // Token numbering - per doctor per day
    tokenNumber: {
        type: Number,
        required: [true, 'Token number is required']
    },

    // Date for grouping tokens by day
    tokenDate: {
        type: Date,
        required: [true, 'Token date is required'],
        default: () => {
            const today = new Date();
            return new Date(today.getFullYear(), today.getMonth(), today.getDate());
        }
    },

    // Status of the token
    status: {
        type: String,
        enum: Object.values(TOKEN_STATUS),
        default: TOKEN_STATUS.WAITING,
        required: true
    },

    // Timestamps for tracking
    actualStartTime: {
        type: Date,
        default: null
    },
    actualEndTime: {
        type: Date,
        default: null
    },

    // Expected times (calculated based on queue position and doctor's average time)
    expectedWaitMinutes: {
        type: Number,
        default: null
    },
    expectedStartTime: {
        type: Date,
        default: null
    },

    // Additional metadata
    cancelReason: {
        type: String,
        default: null
    },
    isEmergency: {
        type: Boolean,
        default: false
    },

    // ─── Phase 2: Patient Discovery Platform ─────────────────────────────────

    // How was this token created? Walk-in via receptionist or via online booking request
    source: {
        type: String,
        enum: ['WALK_IN', 'ONLINE_BOOKING'],
        default: 'WALK_IN'
    },

    // Back-reference to the AppointmentRequest that triggered this token
    // null for walk-in tokens
    appointmentRequestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AppointmentRequest',
        default: null
    },

    // Queue display order for receptionist shuffling
    // null = use tokenNumber order (default FIFO behaviour — fully backward compatible)
    // When set, drives the live queue position shown on tracking pages
    // tokenNumber is NEVER changed — it's the immutable original booking sequence
    sortOrder: {
        type: Number,
        default: null
    }

}, {
    timestamps: true // Adds createdAt and updatedAt automatically
});

// ─── Indexes ─────────────────────────────────────────────────────────────────

// Get tokens for a clinic + doctor + date
tokenSchema.index({ clinicId: 1, doctorId: 1, tokenDate: 1, createdAt: 1 });

// Find next WAITING token efficiently
tokenSchema.index({ clinicId: 1, doctorId: 1, status: 1, queuePosition: 1 });

// Unique token number per doctor per day per clinic
tokenSchema.index({ clinicId: 1, doctorId: 1, tokenDate: 1, tokenNumber: 1 }, { unique: true });

// Phase 2 — Sorted queue: sortOrder takes priority, falls back to tokenNumber
// Used by all queue display and tracking position calculations
tokenSchema.index({ clinicId: 1, doctorId: 1, tokenDate: 1, sortOrder: 1, tokenNumber: 1 });

// Fast tracking slug lookup (already has unique: true on field, no need for duplicate index)

const Token = mongoose.model('Token', tokenSchema);

export default Token;
