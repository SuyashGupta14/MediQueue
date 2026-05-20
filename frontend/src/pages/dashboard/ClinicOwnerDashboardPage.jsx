import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Navbar } from '../../components/layout/Navbar';
import { Users, UserPlus, Settings, Activity, Plus, Crown, AlertCircle, Clock, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { ROUTES } from '../../utils/constants';
import axios from '../../utils/axios';
import { AddDoctorModal } from '../../components/team/AddDoctorModal';
import { AddReceptionistModal } from '../../components/team/AddReceptionistModal';
import { TeamList } from '../../components/team/TeamList';
import { OwnerTabNav } from '../../components/layout/OwnerTabNav';
export const ClinicOwnerDashboardPage = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [clinic, setClinic] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showDoctorModal, setShowDoctorModal] = useState(false);
    const [showReceptionistModal, setShowReceptionistModal] = useState(false);

    const [statsData, setStatsData] = useState({ doctors: 0, receptionists: 0 });
    const [queueOverview, setQueueOverview] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [clinicRes, membersRes, queueRes] = await Promise.all([
                    axios.get('/api/subscription/my-clinic'),
                    axios.get('/api/team/members'),
                    axios.get('/api/team/queue-overview')
                ]);

                if (clinicRes.data.success) {
                    setClinic(clinicRes.data.clinic);
                }

                if (membersRes.data.success) {
                    setStatsData({
                        doctors: membersRes.data.data.doctors.length,
                        receptionists: membersRes.data.data.receptionists.length
                    });
                }

                if (queueRes.data.success) {
                    setQueueOverview(queueRes.data.data);
                }
            } catch (error) {
                console.error('Error fetching dashboard data:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const stats = [
        { label: 'Total Doctors', value: statsData.doctors, icon: Users, color: 'bg-blue-500' },
        { label: 'Total Receptionists', value: statsData.receptionists, icon: UserPlus, color: 'bg-green-500' },
        { label: 'Active Tokens Today', value: queueOverview?.summary?.totalTokens || 0, icon: Activity, color: 'bg-purple-500' },
    ];

    const getSubscriptionBadge = () => {
        // No subscription at all
        if (!clinic?.subscription || clinic.subscription.status === 'PENDING') {
            return (
                <div className="flex items-center justify-between p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center">
                        <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
                        <span className="text-yellow-700 font-medium">No active subscription</span>
                    </div>
                    <Link to={ROUTES.PRICING}>
                        <Button variant="primary" size="sm">Choose Plan</Button>
                    </Link>
                </div>
            );
        }

        const { tier, expiryDate } = clinic.subscription;
        const now = new Date();
        const expiry = new Date(expiryDate);
        const daysLeft = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
        const isExpired = now > expiry;
        const isExpiringSoon = !isExpired && daysLeft <= 5;
        const isPremium = tier === 'PREMIUM';

        // Expired plan — always show Renew button prominently
        if (isExpired) {
            return (
                <div className="flex items-center justify-between p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center">
                        <AlertCircle className="w-6 h-6 text-red-600 mr-3" />
                        <div>
                            <p className="font-semibold text-red-800">{tier} Plan — Expired</p>
                            <p className="text-sm text-red-600">
                                Expired on {expiry.toLocaleDateString()}. Renew to add new team members.
                            </p>
                        </div>
                    </div>
                    <Link to={ROUTES.PRICING}>
                        <Button variant="primary" size="sm">Renew Plan</Button>
                    </Link>
                </div>
            );
        }

        // Active plan
        return (
            <div className={`flex items-center justify-between p-4 rounded-lg border ${
                isExpiringSoon
                    ? 'bg-orange-50 border-orange-200'
                    : 'bg-linear-to-r from-teal-50 to-blue-50 border-teal-200'
            }`}>
                <div className="flex items-center">
                    <Crown className={`w-6 h-6 mr-3 ${isExpiringSoon ? 'text-orange-500' : 'text-teal-600'}`} />
                    <div>
                        <p className="font-semibold text-gray-900">{tier} Plan</p>
                        <p className={`text-sm ${isExpiringSoon ? 'text-orange-600 font-medium' : 'text-gray-500'}`}>
                            {isExpiringSoon
                                ? `⚠ Expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'} — renew soon`
                                : `Expires in ${daysLeft} days (${expiry.toLocaleDateString()})`
                            }
                        </p>
                    </div>
                </div>
                <div className="flex gap-2">
                    {isExpiringSoon && (
                        <Link to={ROUTES.PRICING}>
                            <Button variant="primary" size="sm">Renew</Button>
                        </Link>
                    )}
                    {!isPremium && !isExpiringSoon && (
                        <Link to={ROUTES.PRICING}>
                            <Button variant="outline" size="sm">Upgrade</Button>
                        </Link>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar user={user} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">Clinic Dashboard</h1>
                    <p className="text-gray-600 mt-1">Welcome, {user?.username}</p>
                </div>

                {/* Tab Navigation — shared across all owner pages */}
                <OwnerTabNav />

                {/* Subscription Status */}
                <div className="mb-8">
                    {loading ? (
                        <div className="p-4 bg-gray-100 rounded-lg animate-pulse">Loading subscription...</div>
                    ) : (
                        getSubscriptionBadge()
                    )}
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    {stats.map((stat, index) => (
                        <div key={index} className="bg-white rounded-xl shadow-md p-6">
                            <div className="flex items-center">
                                <div className={`${stat.color} p-3 rounded-lg`}>
                                    <stat.icon className="w-6 h-6 text-white" />
                                </div>
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Queue Overview */}
                {queueOverview && (
                    <div className="bg-white rounded-xl shadow-md p-6 mb-8">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">Today's Queue Overview</h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                            <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                                <div className="flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-yellow-600" />
                                    <span className="text-yellow-700 font-medium">Waiting</span>
                                </div>
                                <p className="text-3xl font-bold text-yellow-600 mt-2">{queueOverview.summary.waitingCount}</p>
                            </div>
                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                <div className="flex items-center gap-2">
                                    <RefreshCw className="w-5 h-5 text-blue-600" />
                                    <span className="text-blue-700 font-medium">In Progress</span>
                                </div>
                                <p className="text-3xl font-bold text-blue-600 mt-2">{queueOverview.summary.inProgressCount}</p>
                            </div>
                            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                                <div className="flex items-center gap-2">
                                    <CheckCircle className="w-5 h-5 text-green-600" />
                                    <span className="text-green-700 font-medium">Completed</span>
                                </div>
                                <p className="text-3xl font-bold text-green-600 mt-2">{queueOverview.summary.completedCount}</p>
                            </div>
                            <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                                <div className="flex items-center gap-2">
                                    <XCircle className="w-5 h-5 text-red-600" />
                                    <span className="text-red-700 font-medium">Cancelled</span>
                                </div>
                                <p className="text-3xl font-bold text-red-600 mt-2">{queueOverview.summary.cancelledCount}</p>
                            </div>
                        </div>
                        {queueOverview.doctorBreakdown?.length > 0 && (
                            <div className="mt-4 pt-4 border-t">
                                <h3 className="text-sm font-medium text-gray-600 mb-2">Per Doctor Stats</h3>
                                <div className="space-y-2">
                                    {queueOverview.doctorBreakdown.map(doc => (
                                        <div key={doc.doctorId} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                            <span className="font-medium">{doc.doctorName}</span>
                                            <div className="flex gap-4 text-sm">
                                                <span className="text-yellow-600">{doc.waiting} waiting</span>
                                                <span className="text-blue-600">{doc.inProgress} in progress</span>
                                                <span className="text-green-600">{doc.completed} done</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Quick Actions */}
                <div className="bg-white rounded-xl shadow-md p-6 mb-8">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <button onClick={() => setShowDoctorModal(true)} className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-teal-500 hover:bg-teal-50 transition-colors">
                            <Plus className="w-8 h-8 text-teal-600 mr-3" />
                            <div className="text-left">
                                <p className="font-semibold text-gray-900">Add Doctor</p>
                                <p className="text-sm text-gray-500">Invite a new doctor</p>
                            </div>
                        </button>

                        <button onClick={() => setShowReceptionistModal(true)} className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors">
                            <Plus className="w-8 h-8 text-green-600 mr-3" />
                            <div className="text-left">
                                <p className="font-semibold text-gray-900">Add Receptionist</p>
                                <p className="text-sm text-gray-500">Assign to doctors</p>
                            </div>
                        </button>

                        <button onClick={() => navigate(ROUTES.CLINIC_OWNER_SETTINGS)} className="flex items-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors">
                            <Settings className="w-8 h-8 text-purple-600 mr-3" />
                            <div className="text-left">
                                <p className="font-semibold text-gray-900">Clinic Settings</p>
                                <p className="text-sm text-gray-500">Manage details</p>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Team Members */}
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Team Members</h2>
                    <TeamList />
                    <AddDoctorModal isOpen={showDoctorModal} onClose={() => setShowDoctorModal(false)} onSuccess={() => setShowDoctorModal(false)} />
                    <AddReceptionistModal isOpen={showReceptionistModal} onClose={() => setShowReceptionistModal(false)} onSuccess={() => setShowReceptionistModal(false)} />
                </div>
            </div>
        </div>
    );
};