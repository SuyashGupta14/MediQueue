import crypto from 'crypto';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Payment from '../src/models/paymentModel.js';
import Clinic from '../src/models/clinicModel.js';

dotenv.config();

const testWebhook = async () => {
    try {
        console.log('1. Connecting to DB...');
        await mongoose.connect(process.env.MONGO_URI);
        
        const clinic = await Clinic.findOne();
        if (!clinic) {
            console.error('No clinic found to test against.');
            process.exit(1);
        }

        console.log('2. Creating a test payment (status CREATED)...');
        const testOrderId = `order_test_${Date.now()}`;
        const payment = new Payment({
            clinicId: clinic._id,
            userId: clinic.owner,
            planId: 'BASIC',
            amount: 99900,
            currency: 'INR',
            razorpayOrderId: testOrderId,
            status: 'CREATED'
        });
        await payment.save();
        console.log(`Payment created: ${payment._id} with order ID: ${testOrderId}`);

        console.log('3. Preparing webhook payload...');
        const payload = JSON.stringify({
            entity: 'event',
            account_id: 'acc_test123',
            event: 'payment.captured',
            contains: ['payment'],
            payload: {
                payment: {
                    entity: {
                        id: `pay_test_${Date.now()}`,
                        entity: 'payment',
                        amount: 99900,
                        currency: 'INR',
                        status: 'captured',
                        order_id: testOrderId
                    }
                }
            },
            created_at: Math.floor(Date.now() / 1000)
        });

        console.log('4. Generating HMAC signature...');
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');

        console.log('5. Sending POST to http://localhost:5000/api/webhooks/razorpay');
        // We use dynamic import for node-fetch or native fetch if node >= 18
        const response = await fetch('http://localhost:5000/api/webhooks/razorpay', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Razorpay-Signature': signature
            },
            body: payload
        });

        const result = await response.json();
        console.log('Response from webhook:', result);

        console.log('6. Checking if DB updated...');
        const updatedPayment = await Payment.findById(payment._id);
        console.log(`Payment status is now: ${updatedPayment.status} (expected: PAID)`);

        process.exit(0);
    } catch (err) {
        console.error('Error during test:', err);
        process.exit(1);
    }
};

testWebhook();
