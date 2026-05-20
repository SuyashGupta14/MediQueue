import mongoose from 'mongoose';

/**
 * Payment Model — stores every Razorpay transaction for audit trail
 * 
 * WHY we need this:
 * Without storing payments, if a customer says "I paid but didn't get my plan",
 * we'd have no way to verify. This gives us a complete payment history.
 * 
 * FLOW:
 * 1. User clicks "Subscribe" → createPaymentOrder → saves record with status CREATED
 * 2. User completes payment → verifyPayment → updates record to PAID
 * 3. If payment fails → record stays CREATED (we know they tried but didn't finish)
 */

const paymentSchema = new mongoose.Schema({
    // WHO paid — links to the clinic and the user who made the payment
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true,
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },

    // WHAT plan they paid for
    planId: {
        type: String,
        enum: ['BASIC', 'PREMIUM'],    // FREE_TRIAL doesn't go through payment
        required: true,
    },

    // HOW MUCH — amount in paise (₹999 = 99900 paise)
    // We store paise because that's what Razorpay uses internally
    amount: {
        type: Number,
        required: true,
    },
    currency: {
        type: String,
        default: 'INR',
    },

    // RAZORPAY IDENTIFIERS — these link our record to Razorpay's system
    razorpayOrderId: {
        type: String,
        required: true,
        unique: true,       // One payment record per order
    },
    razorpayPaymentId: {
        type: String,
        default: null,      // Filled only after successful payment
    },
    razorpaySignature: {
        type: String,
        default: null,      // Filled only after verification
    },

    // RECEIPT — short ID we sent to Razorpay when creating the order
    receipt: {
        type: String,
    },

    // STATUS — tracks the payment lifecycle
    // CREATED  → order created, user hasn't paid yet
    // PAID     → payment verified successfully
    // FAILED   → payment attempt failed
    status: {
        type: String,
        enum: ['CREATED', 'PAID', 'FAILED'],
        default: 'CREATED',
    },
}, {
    timestamps: true,   // Adds createdAt (when order was created) and updatedAt (when payment was verified)
});

// Index for fast lookups: "show me all payments for this clinic"
paymentSchema.index({ clinicId: 1, createdAt: -1 });

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
