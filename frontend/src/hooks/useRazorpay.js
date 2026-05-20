// frontend/src/hooks/useRazorpay.js
import { useState } from 'react';
import axios from '../utils/axios';
import toast from 'react-hot-toast';

export const useRazorpay = () => {
    const [loadingPlan, setLoadingPlan] = useState(null); // tracks which planId is loading

    const initiatePayment = async ({ planId, user, onSuccess, onFailure }) => {
        setLoadingPlan(planId);
        try {
            // Step 1: Create order on backend
            const { data } = await axios.post('/api/subscription/create-order', { planId });

            if (!data.success) throw new Error(data.message);

            // Step 2: Open Razorpay checkout
            const options = {
                key: data.keyId,
                amount: data.order.amount,
                currency: data.order.currency,
                name: 'MediQueue',
                description: `${data.plan.name} Plan — ₹${data.plan.price}/month`,
                order_id: data.order.id,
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
                    } finally {
                        setLoadingPlan(null);
                    }
                },
                prefill: {
                    name: user?.username || '',
                    email: user?.email || '',
                },
                theme: { color: '#0d9488' },
                modal: {
                    ondismiss: () => {
                        setLoadingPlan(null);
                        onFailure?.('dismissed');
                    },
                },
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', (response) => {
                toast.error(`Payment failed: ${response.error.description}`);
                setLoadingPlan(null);
                onFailure?.(response.error);
            });
            rzp.open();
        } catch (error) {
            console.error('Razorpay initiation error:', error.response?.status, error.response?.data);
            toast.error(error.response?.data?.message || 'Failed to initiate payment');
            setLoadingPlan(null);
            onFailure?.(error);
        }
    };

    return { initiatePayment, loadingPlan };
};
