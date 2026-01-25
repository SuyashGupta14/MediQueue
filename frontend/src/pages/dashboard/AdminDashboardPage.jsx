// src/pages/dashboard/AdminDashboardPage.jsx

import React, { useState, useEffect } from 'react';
import { Users, UserCog, Activity, Shield, RefreshCw } from 'lucide-react';
import { userService } from '../../services/userService';
import { Layout } from '../../components/layout/Layout';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../contexts/AuthContext';

export const AdminDashboardPage = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [lastRefresh, setLastRefresh] = useState(new Date());

    const fetchDashboardData = async () => {
        try {
            setLoading(true);

            // Fetch all users
            const response = await userService.getAllUsers();
            if (response.success) {
                setUsers(response.data);

                // Calculate stats
                const roleStats = response.data.reduce((acc, user) => {
                    acc[user.role] = (acc[user.role] || 0) + 1;
                    return acc;
                }, {});

                setStats({
                    total: response.data.length,
                    ...roleStats
                });

                setLastRefresh(new Date());
            }
        } catch (err) {
            console.error('Failed to fetch dashboard data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, []);

    if (loading && !users.length) {
        return (
            <Layout user={user}>
                <Loading text="Loading admin dashboard..." />
            </Layout>
        );
    }

    return (
        <Layout user={user}>
            <div className="mb-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
                        <p className="text-gray-600 mt-1">Manage system users and settings</p>
                    </div>
                    <div className="flex items-center space-x-4">
                        <div className="text-sm text-gray-500">
                            Last updated: {lastRefresh.toLocaleTimeString()}
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchDashboardData}
                            disabled={loading}
                        >
                            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                    </div>
                </div>
            </div>

            {/* Statistics Cards */}
            {stats && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <Card>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-gray-600">Total Users</p>
                                <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total || 0}</p>
                            </div>
                            <div className="p-3 bg-blue-100 rounded-lg">
                                <Users className="w-6 h-6 text-blue-600" />
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-gray-600">Admins</p>
                                <p className="text-3xl font-bold text-gray-900 mt-1">{stats.ADMIN || 0}</p>
                            </div>
                            <div className="p-3 bg-purple-100 rounded-lg">
                                <Shield className="w-6 h-6 text-purple-600" />
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-gray-600">Doctors</p>
                                <p className="text-3xl font-bold text-gray-900 mt-1">{stats.DOCTOR || 0}</p>
                            </div>
                            <div className="p-3 bg-green-100 rounded-lg">
                                <UserCog className="w-6 h-6 text-green-600" />
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-gray-600">Receptionists</p>
                                <p className="text-3xl font-bold text-gray-900 mt-1">{stats.RECEPTIONIST || 0}</p>
                            </div>
                            <div className="p-3 bg-teal-100 rounded-lg">
                                <Activity className="w-6 h-6 text-teal-600" />
                            </div>
                        </div>
                    </Card>
                </div>
            )}

            {/* Users Table */}
            <Card>
                <div className="mb-4">
                    <h2 className="text-xl font-semibold text-gray-900">All Users</h2>
                    <p className="text-sm text-gray-600 mt-1">Manage system users and their roles</p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-gray-200">
                                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Username</th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Email</th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Role</th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
                                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Created</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => (
                                <tr key={u._id} className="border-b border-gray-100 hover:bg-gray-50">
                                    <td className="py-3 px-4 text-sm text-gray-900">{u.username}</td>
                                    <td className="py-3 px-4 text-sm text-gray-600">{u.email}</td>
                                    <td className="py-3 px-4">
                                        <Badge
                                            variant={
                                                u.role === 'ADMIN' ? 'default' :
                                                    u.role === 'DOCTOR' ? 'success' :
                                                        u.role === 'RECEPTIONIST' ? 'info' : 'warning'
                                            }
                                        >
                                            {u.role}
                                        </Badge>
                                    </td>
                                    <td className="py-3 px-4">
                                        <Badge variant={u.isVerified ? 'success' : 'warning'}>
                                            {u.isVerified ? 'Verified' : 'Unverified'}
                                        </Badge>
                                    </td>
                                    <td className="py-3 px-4 text-sm text-gray-600">
                                        {new Date(u.createdAt).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {users.length === 0 && (
                    <div className="text-center py-12">
                        <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                        <p className="text-gray-500">No users found</p>
                    </div>
                )}
            </Card>
        </Layout>
    );
};