import crypto from 'crypto';
import Razorpay from 'razorpay';
import Clinic from '../../models/clinicModel.js';
import Payment from '../../models/paymentModel.js';
import { geocodeAddress } from '../../services/geocodingService.js';

const PLANS = {
    FREE_TRIAL: {
        id: 'FREE_TRIAL',
        name: 'Free Trial',
        price: 0,
        durationDays: 14,
        limits: { maxDoctors: 1, maxReceptionists: 1, maxTokensPerMonth: 100 }
    },
    BASIC: {
        id: 'BASIC',
        name: 'Basic',
        price: 999,
        durationDays: 30,
        limits: { maxDoctors: 3, maxReceptionists: 3, maxTokensPerMonth: 1000 }
    },
    PREMIUM: {
        id: 'PREMIUM',
        name: 'Premium',
        price: 1999,
        durationDays: 30,
        limits: { maxDoctors: -1, maxReceptionists: -1, maxTokensPerMonth: -1 }
    }
};

// Lazily initialised so missing env vars don't crash at import time
let _razorpay = null;
const getRazorpay = () => {
    if (!_razorpay) {
        _razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
    }
    return _razorpay;
};

// ─── Public ──────────────────────────────────────────────────────────────────

export const getPlans = async (req, res) => {
    res.json({ success: true, plans: Object.values(PLANS) });
};

// ─── FREE_TRIAL (no payment) ──────────────────────────────────────────────────

export const selectPlan = async (req, res) => {
    try {
        const { planId } = req.body;
        const plan = PLANS[planId];
        if (!plan) {
            return res.status(400).json({ success: false, message: "Invalid plan" });
        }

        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) {
            return res.status(404).json({ success: false, message: "Clinic not found" });
        }

        const startDate = new Date();
        const expiryDate = new Date(startDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
        clinic.subscription = { tier: planId, status: 'ACTIVE', startDate, expiryDate, limits: plan.limits };
        await clinic.save();

        res.json({ success: true, message: "Plan activated", subscription: clinic.subscription });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─── BASIC / PREMIUM — Step 1: Create Razorpay Order ─────────────────────────

export const createPaymentOrder = async (req, res) => {
    try {
        const { planId } = req.body;
        const plan = PLANS[planId];

        if (!plan) {
            return res.status(400).json({ success: false, message: 'Invalid plan ID' });
        }
        if (plan.price === 0) {
            return res.status(400).json({ success: false, message: 'Use /select for the free trial plan' });
        }

        // Find the clinic (needed for the Payment record)
        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        // Create Razorpay order
        const receipt = `rcpt_${req.user.id.slice(-8)}_${Date.now()}`;
        const order = await getRazorpay().orders.create({
            amount: plan.price * 100,          // paise
            currency: 'INR',
            receipt,
            notes: { userId: req.user.id, planId },
        });

        // Save payment record in DB with status CREATED
        // This is our audit trail — even if the user abandons payment,
        // we know they initiated it
        await Payment.create({
            clinicId: clinic._id,
            userId: req.user.id,
            planId,
            amount: order.amount,               // stored in paise
            currency: order.currency,
            razorpayOrderId: order.id,
            receipt,
            status: 'CREATED',
        });

        res.json({
            success: true,
            keyId: process.env.RAZORPAY_KEY_ID,
            order,
            plan: { name: plan.name, price: plan.price },
        });
    } catch (error) {
        console.error('Razorpay order creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create payment order' });
    }
};

// ─── BASIC / PREMIUM — Step 2: Verify Signature & Activate ──────────────────

export const verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId } = req.body;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planId) {
            return res.status(400).json({ success: false, message: 'Missing required payment fields' });
        }

        // HMAC-SHA256 signature check
        // Razorpay sends: SHA256(order_id + "|" + payment_id) signed with our secret
        // We recreate this and compare — if they match, the payment is genuine
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSignature !== razorpay_signature) {
            // Mark payment as FAILED in our records
            await Payment.findOneAndUpdate(
                { razorpayOrderId: razorpay_order_id },
                { status: 'FAILED' }
            );
            return res.status(400).json({ success: false, message: 'Payment verification failed — signature mismatch' });
        }

        // Signature valid — update payment record to PAID
        await Payment.findOneAndUpdate(
            { razorpayOrderId: razorpay_order_id },
            {
                razorpayPaymentId: razorpay_payment_id,
                razorpaySignature: razorpay_signature,
                status: 'PAID',
            }
        );

        // Activate subscription
        const plan = PLANS[planId];
        if (!plan) {
            return res.status(400).json({ success: false, message: 'Invalid plan ID' });
        }

        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        const startDate = new Date();
        const expiryDate = new Date(startDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
        clinic.subscription = { tier: planId, status: 'ACTIVE', startDate, expiryDate, limits: plan.limits };
        await clinic.save();

        res.json({ success: true, message: 'Payment verified! Subscription activated.', subscription: clinic.subscription });
    } catch (error) {
        console.error('Payment verification error:', error);
        res.status(500).json({ success: false, message: 'Payment verification failed' });
    }
};

// ─── Payment History ─────────────────────────────────────────────────────────

export const getPaymentHistory = async (req, res) => {
    try {
        // Find the owner's clinic
        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        // Fetch all payments for this clinic, newest first
        const payments = await Payment.find({ clinicId: clinic._id })
            .sort({ createdAt: -1 })   // newest first
            .lean();                    // plain objects (faster, no Mongoose overhead)

        // Transform for the frontend — convert paise to rupees, add plan name
        const formatted = payments.map(p => ({
            id: p._id,
            date: p.createdAt,
            planId: p.planId,
            planName: PLANS[p.planId]?.name || p.planId,
            amount: p.amount / 100,     // paise → rupees for display
            currency: p.currency,
            orderId: p.razorpayOrderId,
            paymentId: p.razorpayPaymentId,
            status: p.status,
        }));

        res.json({ success: true, payments: formatted });
    } catch (error) {
        console.error('Payment history error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch payment history' });
    }
};

// ─── Clinic info ──────────────────────────────────────────────────────────────

export const getMyClinic = async (req, res) => {
    try {
        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        const clinicObj = clinic.toObject();
        if (clinicObj.usage && clinicObj.usage.lastResetDate) {
            const now = new Date();
            const lastReset = new Date(clinicObj.usage.lastResetDate);
            if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
                clinicObj.usage.tokensThisMonth = 0;
            }
        }

        res.json({ success: true, clinic: clinicObj });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const updateClinicInfo = async (req, res) => {
    try {
        const {
            name, contact, address, settings,
            latitude, longitude,
            // Phase 2: Patient Portal fields
            description, treatments, isPubliclyListed, bookingSettings
        } = req.body;
        
        // Find the clinic belonging to the logged-in owner
        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        // Check if address changed
        let addressChanged = false;
        if (address) {
            if (
                address.street !== clinic.address?.street ||
                address.city !== clinic.address?.city ||
                address.state !== clinic.address?.state ||
                address.pincode !== clinic.address?.pincode
            ) {
                addressChanged = true;
            }
        }

        // Update allowed fields — original
        if (name) clinic.name = name;
        if (contact) clinic.contact = { ...clinic.contact, ...contact };
        if (address) clinic.address = { ...clinic.address, ...address };
        if (settings) clinic.settings = { ...clinic.settings, ...settings };

        // Check if coordinates changed from current database values
        const currentLng = clinic.location?.coordinates?.[0] || 0;
        const currentLat = clinic.location?.coordinates?.[1] || 0;
        const latNum = Number(latitude);
        const lngNum = Number(longitude);
        const coordsChanged = (latitude !== undefined && longitude !== undefined) && (latNum !== currentLat || lngNum !== currentLng);

        // Update location coordinates if they were explicitly changed by the user (e.g., dragged pin)
        if (coordsChanged && latNum !== 0 && lngNum !== 0) {
            if (!isNaN(latNum) && !isNaN(lngNum) && latNum >= -90 && latNum <= 90 && lngNum >= -180 && lngNum <= 180) {
                clinic.location = {
                    type: 'Point',
                    coordinates: [lngNum, latNum]
                };
            }
        } else if (addressChanged || !clinic.location || (currentLng === 0 && currentLat === 0)) {
            // Auto-geocode on the backend if address changed or coordinates are default [0, 0]
            const coords = await geocodeAddress(clinic.address);
            if (coords && (coords[0] !== 0 || coords[1] !== 0)) {
                clinic.location = {
                    type: 'Point',
                    coordinates: coords
                };
            }
        }

        // Phase 2: Patient Portal fields
        if (description !== undefined) clinic.description = description;
        if (treatments !== undefined) clinic.treatments = treatments;
        if (isPubliclyListed !== undefined) clinic.isPubliclyListed = isPubliclyListed;
        if (bookingSettings !== undefined) {
            clinic.bookingSettings = {
                ...clinic.bookingSettings,
                ...bookingSettings
            };
        }

        await clinic.save();

        res.json({ success: true, message: 'Clinic information updated successfully', clinic });
    } catch (error) {
        console.error('Update clinic error:', error);
        res.status(500).json({ success: false, message: 'Failed to update clinic information' });
    }
};