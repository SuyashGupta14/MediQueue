import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Check, Star, Crown, Zap } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../utils/constants';
import axios from '../../utils/axios';
import { useRazorpay } from '../../hooks/useRazorpay';

const plans = [
    {
        id: 'FREE_TRIAL',
        name: 'Free Trial',
        price: '₹0',
        period: '14 days',
        description: 'Perfect to get started',
        icon: Zap,
        color: 'teal',
        features: [
            '1 Doctor',
            '1 Receptionist',
            '100 tokens/month',
            'Email support',
            'Basic analytics'
        ],
        limits: { doctors: 1, receptionists: 1, tokensPerMonth: 100 }
    },
    {
        id: 'BASIC',
        name: 'Basic',
        price: '₹999',
        period: '/month',
        description: 'For growing clinics',
        icon: Star,
        color: 'blue',
        popular: true,
        features: [
            '3 Doctors',
            '3 Receptionists',
            '1,000 tokens/month',
            'Priority support',
            'Advanced analytics',
            'SMS notifications'
        ],
        limits: { doctors: 3, receptionists: 3, tokensPerMonth: 1000 }
    },
    {
        id: 'PREMIUM',
        name: 'Premium',
        price: '₹1999',
        period: '/month',
        description: 'For large hospitals',
        icon: Crown,
        color: 'purple',
        features: [
            'Unlimited Doctors',
            'Unlimited Receptionists',
            'Unlimited tokens',
            '24/7 Priority support',
            'Custom analytics',
            'SMS + WhatsApp notifications',
            'API access',
            'White-label option'
        ],
        limits: { doctors: -1, receptionists: -1, tokensPerMonth: -1 }
    }
];

export const PricingPage = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [freeLoading, setFreeLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const { initiatePayment, loadingPlan } = useRazorpay();

    const handleSelectPlan = async (planId) => {
        if (!user) {
            navigate(ROUTES.CLINIC_SIGNUP);
            return;
        }

        setError('');

        // FREE_TRIAL — no payment, activate directly
        if (planId === 'FREE_TRIAL') {
            setFreeLoading(true);
            try {
                const response = await axios.post('/api/subscription/select', { planId });
                if (response.data.success) {
                    navigate(ROUTES.CLINIC_OWNER_DASHBOARD);
                }
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to select plan');
            } finally {
                setFreeLoading(false);
            }
            return;
        }

        // BASIC / PREMIUM — Razorpay checkout
        initiatePayment({
            planId,
            user,
            onSuccess: () => navigate(ROUTES.CLINIC_OWNER_DASHBOARD),
            onFailure: (err) => {
                if (err !== 'dismissed') {
                    setError(typeof err === 'string' ? err : 'Payment failed. Please try again.');
                }
            },
        });
    };

    const isLoading = (planId) => {
        if (planId === 'FREE_TRIAL') return freeLoading;
        return loadingPlan === planId;
    };

    const getColorClasses = (color) => {
        const colors = {
            teal: 'bg-teal-600 hover:bg-teal-700 border-teal-600',
            blue: 'bg-blue-600 hover:bg-blue-700 border-blue-600',
            purple: 'bg-purple-600 hover:bg-purple-700 border-purple-600'
        };
        return colors[color] || colors.teal;
    };

    return (
        <div className="min-h-screen bg-linear-to-br from-teal-50 via-blue-50 to-cyan-50 flex flex-col items-center justify-center px-4 py-8">
            <div className="w-full max-w-6xl">
                {/* Header */}
                <div className="text-center mb-8">
                    <Activity className="w-10 h-10 text-teal-600 mx-auto mb-2" />
                    <h1 className="text-3xl font-bold text-gray-900">Choose Your Plan</h1>
                    <p className="text-gray-600 mt-1">Start free, upgrade anytime</p>
                </div>

                {error && (
                    <div className="max-w-md mx-auto mb-6 p-3 bg-red-50 text-red-600 rounded-lg text-center text-sm">
                        {error}
                    </div>
                )}

                {/* Plans Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {plans.map((plan) => (
                        <div
                            key={plan.id}
                            className={`relative bg-white rounded-xl shadow-lg p-5 ${plan.popular ? 'ring-2 ring-blue-500' : ''}`}
                        >
                            {plan.popular && (
                                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                                    <span className="bg-blue-500 text-white px-4 py-1 rounded-full text-sm font-medium">
                                        Most Popular
                                    </span>
                                </div>
                            )}

                            <div className="text-center mb-4">
                                <div className={`inline-flex p-2 rounded-full bg-${plan.color}-100 mb-3`}>
                                    <plan.icon className={`w-6 h-6 text-${plan.color}-600`} />
                                </div>
                                <h2 className="text-xl font-bold text-gray-900">{plan.name}</h2>
                                <p className="text-gray-500 text-sm">{plan.description}</p>
                                <div className="mt-2">
                                    <span className="text-3xl font-bold text-gray-900">{plan.price}</span>
                                    <span className="text-gray-500 text-sm">{plan.period}</span>
                                </div>
                            </div>

                            <ul className="space-y-2 mb-4">
                                {plan.features.map((feature, index) => (
                                    <li key={index} className="flex items-center text-sm">
                                        <Check className={`w-4 h-4 text-green-500 mr-2 shrink-0`} />
                                        <span className="text-gray-600">{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            <button
                                onClick={() => handleSelectPlan(plan.id)}
                                disabled={isLoading(plan.id)}
                                className={`w-full py-2 px-4 rounded-lg font-semibold text-white transition-colors ${getColorClasses(plan.color)} disabled:opacity-50`}
                            >
                                {isLoading(plan.id) ? 'Processing...' : plan.id === 'FREE_TRIAL' ? 'Start Free Trial' : 'Subscribe Now'}
                            </button>
                        </div>
                    ))}
                </div>

                {/* Back Link */}
                <div className="text-center mt-6">
                    <button
                        onClick={() => navigate(user ? ROUTES.CLINIC_OWNER_DASHBOARD : ROUTES.HOME)}
                        className="text-gray-500 hover:text-gray-700 text-sm underline cursor-pointer"
                    >
                        {user ? 'Back to Dashboard' : 'Back to Home'}
                    </button>
                </div>
            </div>
        </div>
    );
};
