/**
 * TokenRecordsPage — Date-wise token history for ALL doctors in the clinic
 *
 * HOW IT WORKS:
 * 1. Owner picks a date (default: today)
 * 2. Optionally filters by a specific doctor
 * 3. Fetches GET /api/team/records?date=YYYY-MM-DD&doctorId=optional
 * 4. Shows summary stats + tokens grouped by doctor
 *
 * WHY it's useful for the owner:
 * - Receptionist can only see their assigned doctor's queue
 * - Owner sees ALL doctors on ANY past or future date
 * - Good for auditing, reviewing busy days, planning staffing
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Navbar } from '../../components/layout/Navbar';
import { OwnerTabNav } from '../../components/layout/OwnerTabNav';
import {
    FileText, Clock, RefreshCw, CheckCircle, XCircle,
    User, Phone, Mail, ChevronDown, ChevronUp, AlertCircle
} from 'lucide-react';
import axios from '../../utils/axios';

// Status badge styles — same colour system as rest of the app
const STATUS_STYLES = {
    WAITING:     'bg-yellow-100 text-yellow-700 border-yellow-300',
    IN_PROGRESS: 'bg-blue-100   text-blue-700   border-blue-300',
    COMPLETED:   'bg-green-100  text-green-700  border-green-300',
    CANCELLED:   'bg-red-100    text-red-700    border-red-300',
};

const StatusBadge = ({ status }) => (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[status] || ''}`}>
        {status.replace('_', ' ')}
    </span>
);

// Single token row inside a doctor section
const TokenRow = ({ token }) => (
    <div className="flex items-center justify-between py-3 px-4 hover:bg-gray-50 transition-colors border-b last:border-0">
        <div className="flex items-center gap-3">
            {/* Token number bubble */}
            <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold text-teal-700">#{token.tokenNumber}</span>
            </div>
            <div>
                <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">{token.patientName}</span>
                </div>
                {token.patientPhone && (
                    <div className="flex items-center gap-2 mt-0.5">
                        <Phone className="w-3 h-3 text-gray-400" />
                        <span className="text-xs text-gray-500">{token.patientPhone}</span>
                    </div>
                )}
                {token.patientEmail && (
                    <div className="flex items-center gap-2 mt-0.5">
                        <Mail className="w-3 h-3 text-gray-400" />
                        <span className="text-xs text-gray-500">{token.patientEmail}</span>
                    </div>
                )}
                {token.cancelReason && (
                    <p className="text-xs text-red-500 mt-0.5">Reason: {token.cancelReason}</p>
                )}
            </div>
        </div>
        <StatusBadge status={token.status} />
    </div>
);

// Collapsible doctor section
const DoctorSection = ({ group }) => {
    const [open, setOpen] = useState(true); // default expanded

    return (
        <div className="bg-white rounded-xl shadow-sm border mb-4 overflow-hidden">
            {/* Doctor header — click to collapse/expand */}
            <button
                onClick={() => setOpen(o => !o)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-teal-600 flex items-center justify-center text-white font-bold text-sm">
                        {group.doctorName.charAt(0).toUpperCase()}
                    </div>
                    <div className="text-left">
                        <p className="font-semibold text-gray-900">{group.doctorName}</p>
                        {group.specialty && (
                            <p className="text-xs text-gray-500">{group.specialty}</p>
                        )}
                    </div>
                    <span className="ml-2 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                        {group.tokens.length} token{group.tokens.length !== 1 ? 's' : ''}
                    </span>
                </div>
                {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
            </button>

            {/* Token list */}
            {open && (
                <div className="border-t">
                    {group.tokens.length === 0 ? (
                        <p className="text-sm text-gray-400 px-5 py-4">No tokens for this doctor.</p>
                    ) : (
                        group.tokens.map(token => <TokenRow key={token.id} token={token} />)
                    )}
                </div>
            )}
        </div>
    );
};

export const TokenRecordsPage = () => {
    const { user } = useAuth();

    // Today's date in YYYY-MM-DD (local time)
    const todayStr = new Date().toLocaleDateString('en-CA'); // 'en-CA' gives YYYY-MM-DD

    const [selectedDate, setSelectedDate] = useState(todayStr);
    const [selectedDoctor, setSelectedDoctor] = useState('');   // '' = all doctors
    const [doctors, setDoctors] = useState([]);                 // for the dropdown
    const [records, setRecords] = useState(null);               // API response data
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Fetch the list of doctors for the filter dropdown (once on mount)
    useEffect(() => {
        const fetchDoctors = async () => {
            try {
                const { data } = await axios.get('/api/team/members');
                if (data.success) {
                    setDoctors(data.data.doctors || []);
                }
            } catch (err) {
                console.error('Failed to load doctors:', err);
            }
        };
        fetchDoctors();
    }, []);

    // Fetch token records whenever date or doctor filter changes
    const fetchRecords = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ date: selectedDate });
            if (selectedDoctor) params.append('doctorId', selectedDoctor);

            const { data } = await axios.get(`/api/team/records?${params}`);
            if (data.success) setRecords(data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load records');
        } finally {
            setLoading(false);
        }
    }, [selectedDate, selectedDoctor]);

    useEffect(() => { fetchRecords(); }, [fetchRecords]);

    // Summary card config
    const summaryCards = records ? [
        { label: 'Total',       value: records.summary.totalTokens,    icon: FileText,     color: 'bg-gray-50   border-gray-200   text-gray-700'   },
        { label: 'Waiting',     value: records.summary.waitingCount,    icon: Clock,        color: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
        { label: 'In Progress', value: records.summary.inProgressCount, icon: RefreshCw,    color: 'bg-blue-50   border-blue-200   text-blue-700'   },
        { label: 'Completed',   value: records.summary.completedCount,  icon: CheckCircle,  color: 'bg-green-50  border-green-200  text-green-700'  },
        { label: 'Cancelled',   value: records.summary.cancelledCount,  icon: XCircle,      color: 'bg-red-50    border-red-200    text-red-700'    },
    ] : [];

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar user={user} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Page header */}
                <div className="mb-2">
                    <h1 className="text-3xl font-bold text-gray-900">Clinic Dashboard</h1>
                    <p className="text-gray-600 mt-1">Welcome, {user?.username}</p>
                </div>

                <OwnerTabNav />

                {/* Section title */}
                <div className="flex items-center gap-3 mb-6">
                    <div className="bg-teal-100 p-2 rounded-lg">
                        <FileText className="w-6 h-6 text-teal-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">Token Records</h2>
                        <p className="text-sm text-gray-500">Date-wise patient token history across all doctors</p>
                    </div>
                </div>

                {/* Filters row */}
                <div className="flex flex-wrap gap-3 mb-6">
                    {/* Date picker */}
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Date</label>
                        <input
                            type="date"
                            value={selectedDate}
                            max={todayStr}           // can't pick future dates
                            onChange={e => setSelectedDate(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                    </div>

                    {/* Doctor filter */}
                    <div className="flex flex-col gap-1">
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Doctor</label>
                        <select
                            value={selectedDoctor}
                            onChange={e => setSelectedDoctor(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 min-w-[180px]"
                        >
                            <option value="">All Doctors</option>
                            {doctors.map(doc => (
                                <option key={doc._id} value={doc._id}>{doc.username}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-lg mb-6">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        {error}
                    </div>
                )}

                {/* Loading skeleton */}
                {loading && (
                    <div className="space-y-4 animate-pulse">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                            {[1,2,3,4,5].map(i => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
                        </div>
                        {[1,2].map(i => <div key={i} className="h-40 bg-gray-200 rounded-xl" />)}
                    </div>
                )}

                {!loading && records && (
                    <>
                        {/* Summary cards */}
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
                            {summaryCards.map(card => (
                                <div key={card.label} className={`border rounded-xl p-4 ${card.color}`}>
                                    <div className="flex items-center gap-2 mb-1">
                                        <card.icon className="w-4 h-4" />
                                        <span className="text-xs font-medium">{card.label}</span>
                                    </div>
                                    <p className="text-3xl font-bold">{card.value}</p>
                                </div>
                            ))}
                        </div>

                        {/* Doctor sections */}
                        {records.doctors.length === 0 ? (
                            <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
                                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <h3 className="font-medium text-gray-900 mb-1">No tokens found</h3>
                                <p className="text-sm text-gray-500">
                                    No tokens were created on {new Date(selectedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.
                                </p>
                            </div>
                        ) : (
                            records.doctors.map(group => (
                                <DoctorSection key={group.doctorId} group={group} />
                            ))
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
