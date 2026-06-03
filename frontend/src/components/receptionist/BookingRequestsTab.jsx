import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, User, Check, X, AlertTriangle, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { bookingService } from '../../services/bookingService';

/**
 * Booking Requests Tab for Receptionist Dashboard
 * 
 * Shows PENDING / READY / Processed booking requests with action buttons.
 */
export const BookingRequestsTab = ({ doctors = [] }) => {
    const [requests, setRequests] = useState([]);
    const [summary, setSummary] = useState({});
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(null); // holds request id being acted on
    const [showProcessed, setShowProcessed] = useState(false);
    const [selectedDoctors, setSelectedDoctors] = useState({}); // { requestId: doctorId }

    const fetchRequests = useCallback(async () => {
        try {
            setLoading(true);
            const res = await bookingService.getClinicRequests();
            if (res.success) {
                setRequests(res.data?.requests || []);
                setSummary(res.data?.summary || {});
            }
        } catch (err) {
            console.error('Failed to fetch booking requests:', err);
            toast.error('Failed to load booking requests');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    // ── Actions ──────────────────────────────────────────────────────

    const handleApprove = async (id) => {
        setActionLoading(id);
        try {
            const res = await bookingService.approveRequest(id);
            if (res.success) {
                toast.success('Request approved! Patient will be notified.');
                await fetchRequests();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to approve request');
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (id) => {
        const reason = prompt('Rejection reason (optional):');
        if (reason === null) return; // user cancelled prompt

        setActionLoading(id);
        try {
            const res = await bookingService.rejectRequest(id, reason);
            if (res.success) {
                toast.success('Request rejected');
                await fetchRequests();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reject request');
        } finally {
            setActionLoading(null);
        }
    };

    const handleCreateToken = async (id) => {
        const doctorId = selectedDoctors[id];
        if (!doctorId) {
            toast.error('Please select a doctor first');
            return;
        }

        setActionLoading(id);
        try {
            const res = await bookingService.createTokenFromRequest(id, doctorId);
            if (res.success) {
                toast.success(`Token #${res.data?.token?.tokenNumber || ''} created!`);
                await fetchRequests();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create token');
        } finally {
            setActionLoading(null);
        }
    };

    // ── Categorize requests ──────────────────────────────────────────

    const pending = requests.filter(r => r.status === 'PENDING');
    const ready = requests.filter(r => r.status === 'READY');
    const processed = requests.filter(r => ['APPROVED', 'REJECTED', 'CONVERTED', 'EXPIRED'].includes(r.status));
    const actionableCount = pending.length + ready.length;

    // ── Helpers ──────────────────────────────────────────────────────

    const formatDate = (dateStr) => {
        if (!dateStr) return '—';
        return new Date(dateStr).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    };

    const statusBadge = (status) => {
        const styles = {
            PENDING: 'bg-yellow-100 text-yellow-700 border-yellow-200',
            APPROVED: 'bg-green-100 text-green-700 border-green-200',
            READY: 'bg-orange-100 text-orange-700 border-orange-200',
            REJECTED: 'bg-red-100 text-red-700 border-red-200',
            CONVERTED: 'bg-blue-100 text-blue-700 border-blue-200',
            EXPIRED: 'bg-gray-100 text-gray-500 border-gray-200',
        };
        return (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${styles[status] || styles.EXPIRED}`}>
                {status}
            </span>
        );
    };

    // ── Loading state ────────────────────────────────────────────────

    if (loading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
                <span className="ml-3 text-gray-500">Loading requests...</span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header badge */}
            {actionableCount > 0 && (
                <div className="flex items-center gap-2 p-3 bg-teal-50 border border-teal-200 rounded-lg">
                    <AlertTriangle className="w-5 h-5 text-teal-600" />
                    <span className="text-sm font-medium text-teal-800">
                        {actionableCount} request{actionableCount !== 1 ? 's' : ''} need{actionableCount === 1 ? 's' : ''} your attention
                    </span>
                </div>
            )}

            {/* ── READY Section (highlighted) ────────────────────────── */}
            {ready.length > 0 && (
                <div>
                    <h3 className="text-lg font-semibold text-orange-700 mb-3 flex items-center gap-2">
                        🔴 Patient Arriving ({ready.length})
                    </h3>
                    <div className="space-y-3">
                        {ready.map(req => (
                            <div key={req._id} className="bg-orange-50 border-2 border-orange-300 rounded-xl p-4 shadow-sm">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <p className="font-semibold text-gray-900 flex items-center gap-2">
                                            <User className="w-4 h-4 text-gray-400" />
                                            {req.patientId?.username || 'Patient'}
                                        </p>
                                        <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {formatDate(req.preferredDate)} · {req.preferredSlot || '—'}
                                        </p>
                                        {req.reason && (
                                            <p className="text-sm text-gray-500 mt-1">Reason: {req.reason}</p>
                                        )}
                                    </div>
                                    {statusBadge(req.status)}
                                </div>
                                <p className="text-sm font-medium text-orange-700 mb-3">
                                    ⚡ Patient is on their way! Create a token now.
                                </p>
                                <div className="flex items-center gap-2">
                                    <select
                                        value={selectedDoctors[req._id] || ''}
                                        onChange={(e) => setSelectedDoctors(prev => ({ ...prev, [req._id]: e.target.value }))}
                                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                                    >
                                        <option value="">Select Doctor...</option>
                                        {doctors.map(d => (
                                            <option key={d._id || d.id} value={d._id || d.id}>
                                                {d.username}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={() => handleCreateToken(req._id)}
                                        disabled={actionLoading === req._id || !selectedDoctors[req._id]}
                                        className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors flex items-center gap-1"
                                    >
                                        {actionLoading === req._id ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Check className="w-4 h-4" />
                                        )}
                                        Create Token
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ── PENDING Section ─────────────────────────────────────── */}
            <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-yellow-500" />
                    Pending Requests ({pending.length})
                </h3>

                {pending.length === 0 ? (
                    <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
                        <p className="text-gray-400">No pending requests</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {pending.map(req => (
                            <div key={req._id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <p className="font-semibold text-gray-900 flex items-center gap-2">
                                            <User className="w-4 h-4 text-gray-400" />
                                            {req.patientId?.username || 'Patient'}
                                        </p>
                                        <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {formatDate(req.preferredDate)} · {req.preferredSlot || '—'}
                                        </p>
                                        {req.reason && (
                                            <p className="text-sm text-gray-500 mt-1">Reason: {req.reason}</p>
                                        )}
                                        <p className="text-xs text-gray-400 mt-1">
                                            Requested {formatDate(req.createdAt)}
                                        </p>
                                    </div>
                                    {statusBadge(req.status)}
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleApprove(req._id)}
                                        disabled={actionLoading === req._id}
                                        className="flex-1 px-3 py-2 bg-green-50 text-green-700 text-sm font-medium rounded-lg border border-green-200 hover:bg-green-100 disabled:opacity-50 transition-colors flex items-center justify-center gap-1"
                                    >
                                        {actionLoading === req._id ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Check className="w-4 h-4" />
                                        )}
                                        Approve
                                    </button>
                                    <button
                                        onClick={() => handleReject(req._id)}
                                        disabled={actionLoading === req._id}
                                        className="flex-1 px-3 py-2 bg-red-50 text-red-700 text-sm font-medium rounded-lg border border-red-200 hover:bg-red-100 disabled:opacity-50 transition-colors flex items-center justify-center gap-1"
                                    >
                                        <X className="w-4 h-4" />
                                        Reject
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ── Processed Section (collapsible) ────────────────────── */}
            {processed.length > 0 && (
                <div>
                    <button
                        onClick={() => setShowProcessed(!showProcessed)}
                        className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors mb-3"
                    >
                        {showProcessed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        Processed ({processed.length})
                    </button>

                    {showProcessed && (
                        <div className="space-y-2">
                            {processed.map(req => (
                                <div key={req._id} className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div>
                                            <p className="text-sm font-medium text-gray-700">
                                                {req.patientId?.username || 'Patient'}
                                            </p>
                                            <p className="text-xs text-gray-400">
                                                {formatDate(req.preferredDate)} · {req.preferredSlot || '—'}
                                            </p>
                                        </div>
                                    </div>
                                    {statusBadge(req.status)}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ── Empty state ─────────────────────────────────────────── */}
            {requests.length === 0 && (
                <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
                    <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 font-medium">No booking requests yet</p>
                    <p className="text-sm text-gray-400 mt-1">
                        Online booking requests from patients will appear here
                    </p>
                </div>
            )}
        </div>
    );
};
