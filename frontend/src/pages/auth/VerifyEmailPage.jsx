import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Activity, CheckCircle, XCircle, Loader } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { ROUTES } from '../../utils/constants';
import axios from '../../utils/axios';

export const VerifyEmailPage = () => {
    const { token } = useParams();
    const [status, setStatus] = useState('loading'); // loading, success, error
    const [message, setMessage] = useState('');
    const hasVerified = useRef(false); // Prevent double API calls in Strict Mode

    useEffect(() => {
        const verifyEmail = async () => {
            // Prevent double verification (React Strict Mode calls useEffect twice)
            if (hasVerified.current) return;
            hasVerified.current = true;

            try {
                const response = await axios.get(`/api/users/verify/${token}`);
                if (response.data.success) {
                    setStatus('success');
                    setMessage(response.data.message);
                }
            } catch (error) {
                setStatus('error');
                setMessage(error.response?.data?.message || 'Verification failed. Link may be expired.');
            }
        };

        if (token) {
            verifyEmail();
        }
    }, [token]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-teal-50 to-blue-50 flex items-center justify-center px-4">
            <div className="max-w-md w-full">
                <div className="text-center mb-8">
                    <div className="flex justify-center mb-4">
                        <Activity className="w-16 h-16 text-teal-600" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900">MediQ</h1>
                </div>

                <div className="bg-white rounded-xl shadow-lg p-8 text-center">
                    {status === 'loading' && (
                        <>
                            <Loader className="w-16 h-16 text-teal-600 mx-auto mb-4 animate-spin" />
                            <h2 className="text-xl font-semibold text-gray-900 mb-2">
                                Verifying your email...
                            </h2>
                            <p className="text-gray-600">Please wait a moment.</p>
                        </>
                    )}

                    {status === 'success' && (
                        <>
                            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                            <h2 className="text-xl font-semibold text-gray-900 mb-2">
                                Email Verified! 🎉
                            </h2>
                            <p className="text-gray-600 mb-6">{message}</p>
                            <Link to={ROUTES.LOGIN}>
                                <Button variant="primary" fullWidth>
                                    Login to Dashboard
                                </Button>
                            </Link>
                        </>
                    )}

                    {status === 'error' && (
                        <>
                            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                            <h2 className="text-xl font-semibold text-gray-900 mb-2">
                                Verification Failed
                            </h2>
                            <p className="text-gray-600 mb-6">{message}</p>
                            <Link to={ROUTES.CLINIC_SIGNUP}>
                                <Button variant="outline" fullWidth>
                                    Try Signing Up Again
                                </Button>
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
