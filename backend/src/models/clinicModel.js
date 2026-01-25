import mongoose from 'mongoose';

// Subscription tiers
export const SUBSCRIPTION_TIERS = {
    FREE_TRIAL: 'FREE_TRIAL',
    BASIC: 'BASIC',
    PRO: 'PRO',
    PREMIUM: 'PREMIUM',
    ENTERPRISE: 'ENTERPRISE'
};

// Subscription status
export const SUBSCRIPTION_STATUS = {
    PENDING: 'PENDING',
    ACTIVE: 'ACTIVE',
    EXPIRED: 'EXPIRED',
    CANCELLED: 'CANCELLED'
};

const clinicSchema = new mongoose.Schema({
    // Basic Info
    name: {
        type: String,
        required: [true, 'Clinic name is required'],
        trim: true
    },

    slug: {
        type: String,
        required: true,
        unique: true,
        lowercase: true
    },

    // Owner (Clinic Owner who subscribed)
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    // Contact Information
    contact: {
        phone: { type: String, required: true },
        email: { type: String, required: true },
        website: String
    },

    // Address
    address: {
        street: String,
        city: { type: String, required: true },
        state: { type: String, required: true },
        country: { type: String, default: 'India' },
        pincode: String
    },

    // Subscription Details
    subscription: {
        tier: {
            type: String,
            enum: Object.values(SUBSCRIPTION_TIERS),
            default: SUBSCRIPTION_TIERS.FREE_TRIAL
        },
        status: {
            type: String,
            enum: Object.values(SUBSCRIPTION_STATUS),
            default: SUBSCRIPTION_STATUS.PENDING
        },
        startDate: Date,
        expiryDate: Date,

        // Limits based on tier
        limits: {
            maxDoctors: { type: Number, default: 1 },
            maxReceptionists: { type: Number, default: 1 },
            maxTokensPerMonth: { type: Number, default: 50 }
        }
    },

    // Usage Tracking
    usage: {
        doctorsCount: { type: Number, default: 1 }, // Owner counts as 1
        receptionistsCount: { type: Number, default: 0 },
        tokensThisMonth: { type: Number, default: 0 },
        lastResetDate: { type: Date, default: Date.now }
    },

    // Settings
    settings: {
        defaultConsultationMinutes: { type: Number, default: 10 },
        workingDays: {
            type: [String],
            default: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
        },
        workingHours: {
            start: { type: String, default: '09:00' },
            end: { type: String, default: '18:00' }
        }
    },

    // Status
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false }

}, {
    timestamps: true
});

// Indexes
clinicSchema.index({ slug: 1 }, { unique: true });
clinicSchema.index({ owner: 1 });
clinicSchema.index({ 'subscription.status': 1 });

const Clinic = mongoose.model('Clinic', clinicSchema);
export default Clinic;
