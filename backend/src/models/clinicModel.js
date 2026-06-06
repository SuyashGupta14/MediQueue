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

    // GeoJSON location field for geo-spatial queries
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] }  // [longitude, latitude]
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

        notifiedThreeDays: { type: Boolean, default: false },
        notifiedOneDay: { type: Boolean, default: false },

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
    isVerified: { type: Boolean, default: false },

    // ─── Phase 2: Patient Discovery Platform ─────────────────────────────────

    // Short description shown on clinic detail page (max 500 chars)
    description: {
        type: String,
        maxlength: [500, 'Description cannot exceed 500 characters'],
        default: null,
        trim: true
    },

    // Treatments offered — used for search filtering (e.g. ['dental', 'ortho'])
    treatments: [{
        type: String,
        trim: true,
        lowercase: true
    }],

    // Clinic photos stored in S3 — each entry has a public URL + S3 key for deletion
    images: {
        type: [{
            url: { type: String, required: true },   // CloudFront/S3 public URL
            key: { type: String, required: true }    // S3 object key (e.g. clinics/abc/img.jpg)
        }],
        validate: [arr => arr.length <= 3, 'Maximum 3 images allowed']
    },

    // Controls whether clinic appears in patient portal search
    // Default true — every clinic is listed unless they opt out
    isPubliclyListed: {
        type: Boolean,
        default: true
    },

    // Denormalized ratings — updated on every new review via aggregation
    // Avoids expensive Review collection joins on every search query
    ratingsCache: {
        averageRating: { type: Number, default: 0, min: 0, max: 5 },
        totalReviews:  { type: Number, default: 0, min: 0 }
    },

    // Online appointment booking settings
    bookingSettings: {
        // Master switch — clinics opt in to accept online booking requests
        acceptOnlineBookings: { type: Boolean, default: false },

        // Max online booking requests allowed per slot (Morning / Evening)
        // Walk-in tokens are NOT counted against this limit
        maxBookingsPerSlot: { type: Number, default: 20, min: 1 },

        // Time slots auto-generated from settings.workingHours
        // label: 'Morning' | 'Evening', start/end in 'HH:mm' 24h format
        slots: [{
            label: { type: String, enum: ['Morning', 'Evening'], required: true },
            start: { type: String, required: true },  // e.g. '09:00'
            end:   { type: String, required: true }   // e.g. '13:00'
        }]
    }

}, {
    timestamps: true
});

// ─── Indexes ─────────────────────────────────────────────────────────────────

// Existing
// Note: slug index is defined via `unique: true` on the field — no need to repeat here
clinicSchema.index({ owner: 1 });
clinicSchema.index({ 'subscription.status': 1 });

// Phase 2 — Patient Discovery
// Full-text search on clinic name and city
clinicSchema.index({ name: 'text', 'address.city': 'text' });

// City + listing status — drives the city-filtered search results page
clinicSchema.index({ 'address.city': 1, isActive: 1, isPubliclyListed: 1 });

// Treatment filter — $elemMatch / $in queries on treatments array
clinicSchema.index({ treatments: 1 });

// Geo-spatial index for location queries
clinicSchema.index({ location: '2dsphere' });

const Clinic = mongoose.model('Clinic', clinicSchema);
export default Clinic;
