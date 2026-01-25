import React, { useState, useEffect } from 'react';
import { Users, UserCheck, UserX, Trash2, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button';
import axios from '../../utils/axios';

export const TeamList = ({ onRefresh }) => {
    const [team, setTeam] = useState({ doctors: [], receptionists: [] });
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(null);

    useEffect(() => {
        fetchTeam();
    }, []);

    const fetchTeam = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/team/members');
            if (response.data.success) {
                setTeam(response.data.data);
            }
        } catch (err) {
            console.error('Error fetching team:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleStatusChange = async (userId, newStatus) => {
        setActionLoading(userId);
        try {
            await axios.put(`/api/team/${userId}/status`, { status: newStatus });
            fetchTeam();
        } catch (err) {
            console.error('Error updating status:', err);
            alert(err.response?.data?.message || 'Failed to update status');
        } finally {
            setActionLoading(null);
        }
    };

    const handleRemove = async (userId, userName) => {
        if (!confirm(`Are you sure you want to remove ${userName}? This action cannot be undone.`)) {
            return;
        }
        setActionLoading(userId);
        try {
            await axios.delete(`/api/team/${userId}`);
            fetchTeam();
        } catch (err) {
            console.error('Error removing user:', err);
            alert(err.response?.data?.message || 'Failed to remove user');
        } finally {
            setActionLoading(null);
        }
    };

    const getStatusBadge = (status) => {
        const styles = {
            ACTIVE: 'bg-green-100 text-green-700',
            PENDING: 'bg-yellow-100 text-yellow-700',
            INACTIVE: 'bg-red-100 text-red-700'
        };
        return (
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${styles[status] || styles.PENDING}`}>
                {status}
            </span>
        );
    };

    const renderMemberRow = (member, role) => (
        <tr key={member._id} className="hover:bg-gray-50">
            <td className="px-4 py-3">
                <div>
                    <p className="font-medium text-gray-900">{member.username}</p>
                    <p className="text-sm text-gray-500">{member.email}</p>
                </div>
            </td>
            <td className="px-4 py-3 text-sm text-gray-600">{role}</td>
            <td className="px-4 py-3">{getStatusBadge(member.status)}</td>
            <td className="px-4 py-3">
                <div className="flex gap-2">
                    {member.status === 'ACTIVE' ? (
                        <button
                            onClick={() => handleStatusChange(member._id, 'INACTIVE')}
                            disabled={actionLoading === member._id}
                            className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg"
                            title="Deactivate"
                        >
                            <UserX className="w-4 h-4" />
                        </button>
                    ) : (
                        <button
                            onClick={() => handleStatusChange(member._id, 'ACTIVE')}
                            disabled={actionLoading === member._id}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg"
                            title="Activate"
                        >
                            <UserCheck className="w-4 h-4" />
                        </button>
                    )}
                    <button
                        onClick={() => handleRemove(member._id, member.username)}
                        disabled={actionLoading === member._id}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        title="Remove"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>
            </td>
        </tr>
    );

    if (loading) {
        return (
            <div className="text-center py-8">
                <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto" />
                <p className="text-gray-500 mt-2">Loading team...</p>
            </div>
        );
    }

    const hasMembers = team.doctors.length > 0 || team.receptionists.length > 0;

    if (!hasMembers) {
        return (
            <div className="text-center py-12 text-gray-500">
                <Users className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p className="text-lg font-medium">No team members yet</p>
                <p className="text-sm">Add doctors and receptionists to get started</p>
            </div>
        );
    }

    return (
        <div>
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-medium text-gray-700">
                    {team.doctors.length} Doctor(s) • {team.receptionists.length} Receptionist(s)
                </h3>
                <button onClick={fetchTeam} className="p-2 hover:bg-gray-100 rounded-lg" title="Refresh">
                    <RefreshCw className="w-4 h-4 text-gray-500" />
                </button>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {team.doctors.map(doc => renderMemberRow(doc, 'Doctor'))}
                        {team.receptionists.map(rec => renderMemberRow(rec, 'Receptionist'))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
