import mongoose from 'mongoose';

/**
 * Appointment Request Status Lifecycle:
 *
 *   PENDING ──► APPROVED ──► READY ──► CONVERTED  (token created, visit happened)
 *      │            │           │
 *      ├──► REJECTED │           └──► CANCELLED (patient cancelled after saying ready)
 *      │            └──► EXPIRED  (slot end time passed, patient never said ready)
 *      └──► CANCELLED             └──► CANCELLED (patient cancelled)
 *
 * Key insight: Token is created ONLY when patient signals "I'm Ready" and
 * receptionist confirms — NOT at approval time. This prevents ghost tokens
 * for patients who book but don't show up.
 */
export const APPOINTMENT_STATUS = {
    PENDING:   'PENDING',    // Patient submitted, waiting for clinic
    APPROVED:  'APPROVED',   // Receptionist approved, patient can now say "I'm ready"
    READY:     'READY',      // Patient tapped "I'm Ready" — receptionist creates token
    CONVERTED: 'CONVERTED',  // Token created from this request — visit in progress
    REJECTED:  'REJECTED',   // Clinic rejected the request
    CANCELLED: 'CANCELLED',  // Patient cancelled at any stage
    EXPIRED:   'EXPIRED'     // Slot end time passed with no action — auto by cron
};

const appointmentRequestSchema = new mongoose.Schema({

    // Which clinic this request is for
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: [true, 'Clinic ID is required']
    },

    // The logged-in patient who made this request
    patientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Patient ID is required']
    },

    // Preferred doctor — optional ("any available doctor" if null)
    doctorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },

    // ─── Booking Details ──────────────────────────────────────────────────────

    // Date of visit — restricted to today or tomorrow only
    preferredDate: {
        type: Date,
        required: [true, 'Preferred date is required']
    },

    // Time slot — Morning or Evening only
    // start/end stored for expiry calculation without re-fetching clinic
    slot: {
        label: {
            type: String,
            enum: ['Morning', 'Evening'],
            required: [true, 'Slot label is required']
        },
        start: { type: String, required: true },  // '09:00'
        end:   { type: String, required: true }   // '13:00'
    },

    // Optional reason for visit (helps receptionist prioritize)
    reason: {
        type: String,
        maxlength: [300, 'Reason cannot exceed 300 characters'],
        default: null,
        trim: true
    },

    // ─── Patient Snapshot ─────────────────────────────────────────────────────
    // Denormalized at request time — so clinic sees patient info even if
    // the patient updates their profile later, and for token creation
    patientInfo: {
        name:  { type: String, required: true, trim: true },
        phone: { type: String, default: null },
        email: { type: String, required: true, lowercase: true }
    },

    // ─── Status & Response ───────────────────────────────────────────────────

    status: {
        type: String,
        enum: Object.values(APPOINTMENT_STATUS),
        default: APPOINTMENT_STATUS.PENDING
    },

    // Receptionist's notes (rejection reason, acceptance note, etc.)
    clinicNotes: {
        type: String,
        maxlength: [300, 'Notes cannot exceed 300 characters'],
        default: null,
        trim: true
    },

    // Who on the clinic side acted on this request
    respondedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    respondedAt: { type: Date, default: null },

    // When patient tapped "I'm Ready" — used for ETA calculations
    readyAt: { type: Date, default: null },

    // ─── Token Link ───────────────────────────────────────────────────────────
    // Populated once receptionist converts this request into a token
    tokenId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Token',
        default: null
    }

}, {
    timestamps: true
});

// ─── Indexes ─────────────────────────────────────────────────────────────────

// Receptionist views pending/ready requests for their clinic, sorted by time
appointmentRequestSchema.index({ clinicId: 1, status: 1, createdAt: -1 });

// Patient views their own request history
appointmentRequestSchema.index({ patientId: 1, createdAt: -1 });

// Slot capacity check — count bookings per clinic + date + slot
appointmentRequestSchema.index({ clinicId: 1, preferredDate: 1, 'slot.label': 1 });

// Expiry cron — find APPROVED requests past their slot end time
appointmentRequestSchema.index({ status: 1, preferredDate: 1, 'slot.end': 1 });

const AppointmentRequest = mongoose.model('AppointmentRequest', appointmentRequestSchema);
export default AppointmentRequest;
