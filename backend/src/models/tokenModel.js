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
        required: [true, 'Patient ID is required']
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
    }
}, {
    timestamps: true // Adds createdAt and updatedAt automatically
});

// Index for efficient querying
// Get tokens for a specific doctor on a specific date
tokenSchema.index({ doctorId: 1, tokenDate: 1, createdAt: 1 });

// Index for finding next WAITING token efficiently
tokenSchema.index({ doctorId: 1, status: 1, createdAt: 1 });

// Ensure unique token number per doctor per day
tokenSchema.index({ doctorId: 1, tokenDate: 1, tokenNumber: 1 }, { unique: true });

const Token = mongoose.model('Token', tokenSchema);

export default Token;
