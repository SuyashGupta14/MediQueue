# MediQueue — Razorpay Payment Integration Plan

## Your Questions Answered First

### Does Razorpay/Stripe have a test/simulation mode?

**Yes — both have full sandbox (test) modes that simulate real payments exactly.**

| Feature | Razorpay Test Mode | Stripe Test Mode |
|---|---|---|
| Real money involved | ❌ No | ❌ No |
| KYC / Business account needed | ❌ No for test | ❌ No for test |
| Looks like real checkout | ✅ Yes | ✅ Yes |
| Test card numbers provided | ✅ Yes | ✅ Yes |
| Webhooks work | ✅ Yes | ✅ Yes |
| Best for Indian projects | ✅ **Razorpay** (INR, UPI) | ⚠ Stripe (USD focused) |

**Recommendation: Use Razorpay** — it's India-focused, supports INR/UPI/NetBanking, has excellent test mode, and is widely used in Indian startups. Your project will look authentic and production-ready.

---

### How Real Payment Gateways Work (Simplified)

```
Clinic Owner clicks "Buy Premium"
        ↓
Backend creates an ORDER on Razorpay (₹1999, 30 days)
        ↓
Frontend opens Razorpay Checkout popup (hosted by Razorpay)
        ↓
User enters test card → Payment "succeeds"
        ↓
Razorpay returns: payment_id, order_id, signature
        ↓
Backend VERIFIES the signature (cryptographic proof it's real)
        ↓
Backend activates subscription in DB
        ↓
User gets redirected to dashboard with active plan
```

> [!IMPORTANT]
> The **signature verification** step is critical. Never trust the frontend to tell you "payment succeeded" — always verify with Razorpay's secret key on the backend.

---

## Phase 1: Setup (15 minutes)

### 1.1 Create Razorpay Account
1. Go to [razorpay.com](https://razorpay.com) → Sign up (free, no KYC for test mode)
2. Dashboard → Settings → API Keys → **Generate Test Key**
3. You get: `rzp_test_XXXXXXXXXXXX` (Key ID) and a Key Secret

### 1.2 Install Dependencies

```bash
# Backend
cd backend
npm install razorpay crypto

# Frontend  
cd frontend
# No install needed — Razorpay uses a CDN script
```

### 1.3 Add Environment Variables

```env
# backend/.env
RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXX
RAZORPAY_KEY_SECRET=your_secret_here
```

```env
# frontend/.env
VITE_RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXX
```

---

## Phase 2: Backend Changes

### 2.1 Update `subscriptionController.js`

Replace the current `selectPlan` (which directly activates without payment) with:

```js
// backend/src/controllers/subscription/subscriptionController.js
import Razorpay from 'razorpay';
import crypto from 'crypto';
import Clinic from '../../models/clinicModel.js';

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const PLANS = {
    FREE_TRIAL: { id: 'FREE_TRIAL', name: 'Free Trial', price: 0, durationDays: 14,
        limits: { maxDoctors: 1, maxReceptionists: 1, maxTokensPerMonth: 50 } },
    BASIC: { id: 'BASIC', name: 'Basic', price: 999, durationDays: 30,
        limits: { maxDoctors: 3, maxReceptionists: 3, maxTokensPerMonth: 200 } },
    PREMIUM: { id: 'PREMIUM', name: 'Premium', price: 1999, durationDays: 30,
        limits: { maxDoctors: -1, maxReceptionists: -1, maxTokensPerMonth: -1 } },
};

// Step 1: Create Razorpay order (called when user clicks "Buy")
export const createPaymentOrder = async (req, res) => {
    try {
        const { planId } = req.body;
        const plan = PLANS[planId];
        if (!plan) return res.status(400).json({ success: false, message: 'Invalid plan' });

        // Free trial — activate directly, no payment needed
        if (plan.price === 0) {
            return activateFreePlan(req, res, plan);
        }

        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) return res.status(404).json({ success: false, message: 'Clinic not found' });

        // Create order on Razorpay (amount in paise: ₹999 = 99900 paise)
        const order = await razorpay.orders.create({
            amount: plan.price * 100, // paise
            currency: 'INR',
            receipt: `mediqueue_${clinic._id}_${Date.now()}`,
            notes: {
                clinicId: clinic._id.toString(),
                planId: plan.id,
                clinicName: clinic.name,
            },
        });

        res.json({
            success: true,
            order: {
                id: order.id,
                amount: order.amount,
                currency: order.currency,
            },
            plan: { name: plan.name, price: plan.price },
            keyId: process.env.RAZORPAY_KEY_ID,
        });
    } catch (error) {
        console.error('Create payment order error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Step 2: Verify payment signature and activate subscription
export const verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId } = req.body;

        // Cryptographic signature verification — proves payment is genuine
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSignature !== razorpay_signature) {
            return res.status(400).json({ success: false, message: 'Payment verification failed — invalid signature' });
        }

        // Signature valid → activate subscription
        const plan = PLANS[planId];
        const clinic = await Clinic.findOne({ owner: req.user.id });

        const startDate = new Date();
        const expiryDate = new Date(startDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

        clinic.subscription = {
            tier: planId,
            status: 'ACTIVE',
            startDate,
            expiryDate,
            limits: plan.limits,
            // Store payment reference for records
            lastPaymentId: razorpay_payment_id,
            lastOrderId: razorpay_order_id,
        };
        await clinic.save();

        res.json({
            success: true,
            message: `${plan.name} plan activated successfully!`,
            subscription: clinic.subscription,
        });
    } catch (error) {
        console.error('Verify payment error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Helper for free plan activation
const activateFreePlan = async (req, res, plan) => {
    const clinic = await Clinic.findOne({ owner: req.user.id });
    const startDate = new Date();
    const expiryDate = new Date(startDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
    clinic.subscription = { tier: plan.id, status: 'ACTIVE', startDate, expiryDate, limits: plan.limits };
    await clinic.save();
    res.json({ success: true, message: 'Free trial activated!', subscription: clinic.subscription });
};

export const getPlans = async (req, res) => {
    res.json({ success: true, plans: Object.values(PLANS) });
};

export const getMyClinic = async (req, res) => {
    try {
        const clinic = await Clinic.findOne({ owner: req.user.id });
        if (!clinic) return res.status(404).json({ success: false, message: 'Clinic not found' });
        res.json({ success: true, clinic });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
```

### 2.2 Update `subscriptionRoutes.js`

```js
import express from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
    getPlans,
    createPaymentOrder,
    verifyPayment,
    getMyClinic,
} from '../controllers/subscription/subscriptionController.js';

const router = express.Router();

router.get('/plans', getPlans);
router.get('/my-clinic', protect, getMyClinic);
router.post('/create-order', protect, createPaymentOrder);   // NEW
router.post('/verify-payment', protect, verifyPayment);       // NEW

export default router;
```

---

## Phase 3: Frontend Changes

### 3.1 Add Razorpay Script to `index.html`

```html
<!-- frontend/index.html — inside <head> -->
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
```

### 3.2 Create `useRazorpay.js` Hook

```js
// frontend/src/hooks/useRazorpay.js
import { useState } from 'react';
import axios from '../utils/axios';
import toast from 'react-hot-toast';

export const useRazorpay = () => {
    const [loading, setLoading] = useState(false);

    const initiatePayment = async ({ planId, onSuccess, onFailure }) => {
        setLoading(true);
        try {
            // Step 1: Create order on backend
            const { data } = await axios.post('/api/subscription/create-order', { planId });

            if (!data.success) throw new Error(data.message);

            // Free plan — already activated, no checkout needed
            if (!data.order) {
                toast.success(data.message);
                onSuccess?.(data.subscription);
                return;
            }

            // Step 2: Open Razorpay checkout
            const options = {
                key: data.keyId,
                amount: data.order.amount,
                currency: data.order.currency,
                name: 'MediQueue',
                description: `${data.plan.name} Plan — ₹${data.plan.price}/month`,
                order_id: data.order.id,
                image: '/favicon.ico',
                handler: async (response) => {
                    // Step 3: Verify payment on backend
                    try {
                        const verifyRes = await axios.post('/api/subscription/verify-payment', {
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            planId,
                        });
                        if (verifyRes.data.success) {
                            toast.success('🎉 Subscription activated!');
                            onSuccess?.(verifyRes.data.subscription);
                        }
                    } catch (err) {
                        toast.error('Payment verification failed. Contact support.');
                        onFailure?.(err);
                    }
                },
                prefill: {
                    // Prefill from user context in PricingPage
                },
                theme: { color: '#0d9488' }, // teal-600 to match MediQueue brand
                modal: {
                    ondismiss: () => {
                        toast('Payment cancelled', { icon: 'ℹ️' });
                        onFailure?.('dismissed');
                    },
                },
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', (response) => {
                toast.error(`Payment failed: ${response.error.description}`);
                onFailure?.(response.error);
            });
            rzp.open();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to initiate payment');
            onFailure?.(error);
        } finally {
            setLoading(false);
        }
    };

    return { initiatePayment, loading };
};
```

### 3.3 Update `PricingPage.jsx`

Replace the current `selectPlan` call in the pricing page's button handler with:

```jsx
import { useRazorpay } from '../../hooks/useRazorpay';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../utils/constants';

// Inside the component:
const { initiatePayment, loading } = useRazorpay();
const navigate = useNavigate();

const handleSelectPlan = (planId) => {
    initiatePayment({
        planId,
        onSuccess: () => {
            navigate(ROUTES.CLINIC_OWNER_DASHBOARD);
        },
    });
};

// In JSX — replace the existing onClick:
<Button
    onClick={() => handleSelectPlan(plan.id)}
    disabled={loading}
    variant="primary"
    fullWidth
>
    {loading ? 'Processing...' : plan.price === 0 ? 'Start Free Trial' : `Pay ₹${plan.price}`}
</Button>
```

---

## Phase 4: Test Cards (Demo)

Use these during checkout — **no real money charged:**

| Card Number | CVV | Expiry | Result |
|---|---|---|---|
| `4111 1111 1111 1111` | Any 3 digits | Any future date | ✅ Success |
| `5267 3181 8797 5449` | Any | Any future date | ✅ Success (Mastercard) |
| `4000 0000 0000 0002` | Any | Any future date | ❌ Failure (to test failures) |

**UPI Test:** Enter `success@razorpay` as UPI ID → simulates success

---

## Phase 5: Clinic Model Update (minor)

Add payment reference fields to the subscription schema in `clinicModel.js`:

```js
subscription: {
    // ... existing fields ...
    lastPaymentId: { type: String },   // razorpay payment_id
    lastOrderId: { type: String },     // razorpay order_id
}
```

---

## Implementation Order

```mermaid
graph LR
    A["1. Create Razorpay account\n(5 min)"] --> B["2. Install razorpay package\nAdd env vars (5 min)"]
    B --> C["3. Update subscriptionController\n(20 min)"]
    C --> D["4. Update subscriptionRoutes\n(5 min)"]
    D --> E["5. Add Razorpay script\nto index.html (2 min)"]
    E --> F["6. Create useRazorpay hook\n(15 min)"]
    F --> G["7. Update PricingPage\n(10 min)"]
    G --> H["8. Test with test cards\n(10 min)"]
```

**Total estimated time: ~1.5 hours**

---

## What This Looks Like in Your Project Demo

1. Evaluator opens PricingPage → sees ₹999 Basic / ₹1999 Premium plans
2. Clicks **"Pay ₹1999"** → Real-looking Razorpay popup opens with MediQueue branding
3. Enters test card `4111 1111 1111 1111` → clicks Pay
4. Payment "succeeds" → redirected to dashboard with "Premium Plan — Active"
5. Can now add unlimited doctors/receptionists
6. **No real money involved at any point**

> [!TIP]
> This is **identical to how production Razorpay works** — the only difference is test API keys vs live keys. If you ever want to go live, you just swap the keys and complete KYC on Razorpay.

> [!NOTE]
> **About Stripe:** Stripe also has test mode with `sk_test_...` keys and test cards like `4242 4242 4242 4242`. The integration pattern is similar. Stripe is better if you want international payments (USD/EUR). For an Indian college project, Razorpay is the better choice.
