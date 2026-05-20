/**
 * TransactionsPage — Shows all payment history for the clinic owner
 * 
 * DATA FLOW:
 * 1. Page loads → calls GET /api/subscription/payments
 * 2. Backend fetches Payment records from DB for this clinic
 * 3. Returns array of { id, date, planName, amount, orderId, paymentId, status }
 * 4. We display them in a table with status badges
 * 
 * STATUS MEANINGS:
 * - CREATED → User clicked "Subscribe" but didn't complete payment (abandoned)
 * - PAID    → Payment verified successfully, subscription activated
 * - FAILED  → Payment attempt failed (signature mismatch)
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Navbar } from '../../components/layout/Navbar';
import { OwnerTabNav } from '../../components/layout/OwnerTabNav';
import { CreditCard, IndianRupee, Calendar, Hash, AlertCircle } from 'lucide-react';
import axios from '../../utils/axios';

export const TransactionsPage = () => {
    const { user } = useAuth();
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchPayments = async () => {
            try {
                const { data } = await axios.get('/api/subscription/payments');
                if (data.success) {
                    setPayments(data.payments);
                }
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load transactions');
            } finally {
                setLoading(false);
            }
        };
        fetchPayments();
    }, []);

    // Returns Tailwind classes + label for each payment status
    const getStatusBadge = (status) => {
        const styles = {
            PAID: 'bg-green-100 text-green-700 border-green-300',
            CREATED: 'bg-yellow-100 text-yellow-700 border-yellow-300',
            FAILED: 'bg-red-100 text-red-700 border-red-300',
        };
        return (
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status] || styles.CREATED}`}>
                {status}
            </span>
        );
    };

    // Format date like "20 May 2026, 12:23 PM"
    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar user={user} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-2">
                    <h1 className="text-3xl font-bold text-gray-900">Clinic Dashboard</h1>
                    <p className="text-gray-600 mt-1">Welcome, {user?.username}</p>
                </div>

                {/* Tab Navigation */}
                <OwnerTabNav />

                {/* Page Title */}
                <div className="flex items-center gap-3 mb-6">
                    <div className="bg-teal-100 p-2 rounded-lg">
                        <CreditCard className="w-6 h-6 text-teal-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">Payment History</h2>
                        <p className="text-sm text-gray-500">All subscription transactions for your clinic</p>
                    </div>
                </div>

                {/* Error State */}
                {error && (
                    <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-lg mb-6">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        {error}
                    </div>
                )}

                {/* Loading State */}
                {loading ? (
                    <div className="bg-white rounded-xl shadow-md p-8">
                        <div className="animate-pulse space-y-4">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="h-12 bg-gray-100 rounded" />
                            ))}
                        </div>
                    </div>
                ) : payments.length === 0 ? (
                    /* Empty State */
                    <div className="bg-white rounded-xl shadow-md p-12 text-center">
                        <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-1">No transactions yet</h3>
                        <p className="text-gray-500">Payment records will appear here when you subscribe to a plan.</p>
                    </div>
                ) : (
                    /* Transactions Table */
                    <div className="bg-white rounded-xl shadow-md overflow-hidden">
                        {/* Desktop Table — hidden on mobile */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 border-b">
                                    <tr>
                                        <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                        <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Plan</th>
                                        <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                                        <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Order ID</th>
                                        <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Payment ID</th>
                                        <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {payments.map((payment) => (
                                        <tr key={payment.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {formatDate(payment.date)}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-sm font-medium text-gray-900">{payment.planName}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-sm font-semibold text-gray-900">₹{payment.amount}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-mono text-gray-500">{payment.orderId}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-mono text-gray-500">
                                                    {payment.paymentId || '—'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {getStatusBadge(payment.status)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards — shown only on small screens */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {payments.map((payment) => (
                                <div key={payment.id} className="p-4 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-gray-900">{payment.planName}</span>
                                        {getStatusBadge(payment.status)}
                                    </div>
                                    <div className="flex items-center gap-2 text-sm text-gray-500">
                                        <Calendar className="w-3.5 h-3.5" />
                                        {formatDate(payment.date)}
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                        <IndianRupee className="w-3.5 h-3.5 text-gray-500" />
                                        <span className="font-semibold text-gray-900">₹{payment.amount}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-gray-400">
                                        <Hash className="w-3 h-3" />
                                        <span className="font-mono">{payment.orderId}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
