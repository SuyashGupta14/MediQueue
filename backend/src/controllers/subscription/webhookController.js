import crypto from 'crypto';
import Clinic from '../../models/clinicModel.js';
import Payment from '../../models/paymentModel.js';

/**
 * Razorpay Webhook Controller
 *
 * WHY do we need this?
 * The frontend verify-payment flow works great most of the time. But what if:
 * - The user's browser crashes after paying but before our frontend calls /verify-payment
 * - The user closes the tab right after paying
 * - Network drops between Razorpay checkout and our server
 *
 * In all these cases, the user HAS paid but our DB still shows status: CREATED.
 * Razorpay solves this by sending a webhook — a server-to-server HTTP call —
 * to tell us "hey, this payment was captured". This is our safety net.
 *
 * HOW IT WORKS:
 * 1. Razorpay sends POST to /api/webhooks/razorpay with event data
 * 2. We verify the signature using our webhook secret (different from API secret)
 * 3. If it's a payment.captured event, we find the matching payment record
 * 4. If the payment is still CREATED (not yet verified by frontend), we update it to PAID
 *    and activate the subscription
 * 5. If it's already PAID (frontend already handled it), we skip — no double processing
 */

// Plan config — same as subscriptionController (DRY improvement: could be shared module)
const PLANS = {
    BASIC: {
        id: 'BASIC',
        durationDays: 30,
        limits: { maxDoctors: 3, maxReceptionists: 3, maxTokensPerMonth: 1000 },
    },
    PREMIUM: {
        id: 'PREMIUM',
        durationDays: 30,
        limits: { maxDoctors: -1, maxReceptionists: -1, maxTokensPerMonth: -1 },
    },
};

export const handleRazorpayWebhook = async (req, res) => {
    try {
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

        // If no webhook secret is configured, skip verification (dev mode)
        if (!webhookSecret) {
            console.warn('RAZORPAY_WEBHOOK_SECRET not set — skipping webhook');
            return res.status(200).json({ status: 'ok' });
        }

        // ── Step 1: Verify the webhook signature ──────────────────────────
        // Razorpay signs the raw body with HMAC-SHA256 using our webhook secret
        // and sends the signature in the X-Razorpay-Signature header
        const signature = req.headers['x-razorpay-signature'];
        if (!signature) {
            return res.status(400).json({ error: 'Missing signature header' });
        }

        const expectedSignature = crypto
            .createHmac('sha256', webhookSecret)
            .update(req.body) // req.body is raw Buffer thanks to express.raw()
            .digest('hex');

        if (expectedSignature !== signature) {
            console.error('Webhook signature mismatch');
            return res.status(400).json({ error: 'Invalid signature' });
        }

        // ── Step 2: Parse the event ───────────────────────────────────────
        const event = JSON.parse(req.body.toString());

        // We only care about payment.captured — the money is in our account
        if (event.event !== 'payment.captured') {
            // Acknowledge other events so Razorpay doesn't retry them
            return res.status(200).json({ status: 'ignored', event: event.event });
        }

        const paymentEntity = event.payload?.payment?.entity;
        if (!paymentEntity) {
            return res.status(400).json({ error: 'Malformed payload' });
        }

        const razorpayOrderId = paymentEntity.order_id;
        const razorpayPaymentId = paymentEntity.id;

        // ── Step 3: Find the matching payment record ──────────────────────
        const payment = await Payment.findOne({ razorpayOrderId });

        if (!payment) {
            // Could be a payment from a different system or a test
            console.warn(`Webhook: No payment record found for order ${razorpayOrderId}`);
            return res.status(200).json({ status: 'no_record' });
        }

        // ── Step 4: Only process if not already handled ───────────────────
        if (payment.status === 'PAID') {
            // Frontend already verified this — nothing to do
            return res.status(200).json({ status: 'already_processed' });
        }

        // Update payment record
        payment.razorpayPaymentId = razorpayPaymentId;
        payment.status = 'PAID';
        await payment.save();

        // ── Step 5: Activate the subscription ─────────────────────────────
        const plan = PLANS[payment.planId];
        if (plan) {
            const clinic = await Clinic.findById(payment.clinicId);
            if (clinic) {
                const startDate = new Date();
                const expiryDate = new Date(startDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

                clinic.subscription = {
                    tier: payment.planId,
                    status: 'ACTIVE',
                    startDate,
                    expiryDate,
                    limits: plan.limits,
                };
                await clinic.save();

                console.log(`Webhook: Activated ${payment.planId} for clinic ${clinic._id}`);
            }
        }

        res.status(200).json({ status: 'ok' });
    } catch (error) {
        console.error('Webhook processing error:', error);
        // Always return 200 to prevent Razorpay from retrying on our errors
        // (we log the error for debugging but don't want infinite retries)
        res.status(200).json({ status: 'error_logged' });
    }
};
