// src/pages/dashboard/ReceptionistDashboardPage.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Plus, Calendar, User, Key } from 'lucide-react';
import toast from 'react-hot-toast';
import { queueService } from '../../services/queueService';
import { tokenService } from '../../services/tokenService';
import { userService } from '../../services/userService';
import { Layout } from '../../components/layout/Layout';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { Modal } from '../../components/common/Modal';
import { TokenCard } from '../../components/queue/TokenCard';
import { QueueStats } from '../../components/queue/QueueStats';
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../utils/constants';

export const ReceptionistDashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queueData, setQueueData] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newToken, setNewToken] = useState({ doctorId: '', patientName: '', patientPhone: '', patientEmail: '' });
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchDoctors = useCallback(async () => {
    try {
      const doctorsRes = await userService.getUsersByRole('DOCTOR');

      if (doctorsRes.success) setDoctors(doctorsRes.data || []);

      // Set first doctor as default
      if (doctorsRes.data && doctorsRes.data.length > 0 && !selectedDoctor) {
        setSelectedDoctor(doctorsRes.data[0]._id || doctorsRes.data[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  }, [selectedDoctor]);

  const fetchQueue = useCallback(async () => {
    if (!selectedDoctor || !selectedDate) return;

    try {
      setLoading(true);
      setError('');
      const response = await queueService.getReceptionistQueue(
        selectedDoctor,
        selectedDate
      );
      if (response.success) {
        setQueueData(response.data);
        setLastRefresh(new Date());
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch queue data');
    } finally {
      setLoading(false);
    }
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    fetchDoctors();
  }, []);

  useEffect(() => {
    if (selectedDoctor) {
      fetchQueue();

      // Auto-refresh every 30 seconds
      const interval = setInterval(fetchQueue, 30000);
      return () => clearInterval(interval);
    }
  }, [selectedDoctor, selectedDate, fetchQueue]);

  // Show first-login reminder
  useEffect(() => {
    if (user?.isFirstLogin) {
      toast('🔐 Please change your temporary password for security!', {
        duration: 8000,
        icon: '⚠️'
      });
    }
  }, [user]);

  const handleCreateToken = async () => {
    if (actionLoading) return;

    if (!newToken.doctorId || !newToken.patientName) {
      alert('Please select doctor and enter patient name');
      return;
    }

    setActionLoading(true);
    try {
      const response = await tokenService.createToken(
        newToken.doctorId,
        { name: newToken.patientName, phone: newToken.patientPhone, email: newToken.patientEmail }
      );
      if (response.success) {
        setShowCreateModal(false);
        setNewToken({ doctorId: '', patientName: '', patientPhone: '', patientEmail: '' });
        toast.success(`Token #${response.data.token.tokenNumber} created!`);
        await fetchQueue();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create token');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelToken = async (tokenId) => {
    if (actionLoading) return;

    const reason = prompt('Enter cancellation reason (optional):');
    if (reason === null) return; // User cancelled

    setActionLoading(true);
    try {
      const response = await tokenService.cancelToken(tokenId, reason);
      if (response.success) {
        await fetchQueue();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel token');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <Layout user={user}>
      <div className="mb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Receptionist Dashboard</h1>
            <p className="text-gray-600 mt-1">Manage appointments and queues</p>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={() => navigate(ROUTES.CHANGE_PASSWORD)}>
              <Key className="w-4 h-4 mr-2" />
              Change Password
            </Button>
            <Button variant="primary" onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Token
            </Button>
          </div>
        </div>

        <Card className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Doctor
              </label>
              <select
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="">Choose a doctor...</option>
                {doctors.map((doctor) => (
                  <option key={doctor._id || doctor.id} value={doctor._id || doctor.id}>
                    {doctor.username} - {doctor.email}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>

            <div className="flex items-end">
              <Button
                variant="outline"
                fullWidth
                onClick={fetchQueue}
                disabled={loading || !selectedDoctor}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Refresh Queue
              </Button>
            </div>
          </div>

          {lastRefresh && selectedDoctor && (
            <div className="mt-4 text-sm text-gray-500">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </div>
          )}
        </Card>
      </div>

      {loading && !queueData && <Loading text="Loading queue..." />}

      {!loading && !selectedDoctor && (
        <Card className="text-center py-12">
          <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Please select a doctor to view their queue</p>
        </Card>
      )}

      {queueData && selectedDoctor && (
        <>
          <QueueStats summary={queueData.summary} />

          {/* In Progress */}
          {queueData.inProgress && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Current Consultation
              </h2>
              <div className="max-w-md">
                <TokenCard token={queueData.inProgress} />
              </div>
            </div>
          )}

          {/* Waiting Queue */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Waiting Queue ({queueData.waiting?.length || 0})
            </h2>
            {queueData.waiting && queueData.waiting.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {queueData.waiting.map((token) => (
                  <div key={token.tokenId}>
                    <TokenCard token={token} />
                    <Button
                      variant="danger"
                      size="sm"
                      fullWidth
                      className="mt-2"
                      onClick={() => handleCancelToken(token.tokenId)}
                      disabled={actionLoading}
                    >
                      Cancel Token
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <Card>
                <p className="text-center text-gray-500 py-8">No patients waiting</p>
              </Card>
            )}
          </div>

          {/* Completed */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Completed ({queueData.completed?.length || 0})
            </h2>
            {queueData.completed && queueData.completed.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {queueData.completed.map((token) => (
                  <TokenCard key={token.tokenId} token={token} />
                ))}
              </div>
            ) : (
              <Card>
                <p className="text-center text-gray-500 py-8">
                  No completed consultations yet
                </p>
              </Card>
            )}
          </div>

          {/* Cancelled */}
          {queueData.cancelled && queueData.cancelled.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Cancelled ({queueData.cancelled.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {queueData.cancelled.map((token) => (
                  <TokenCard key={token.tokenId} token={token} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Token Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Token"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Doctor
            </label>
            <select
              value={newToken.doctorId}
              onChange={(e) => setNewToken({ ...newToken, doctorId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="">Choose a doctor...</option>
              {doctors.map((doctor) => (
                <option key={doctor._id || doctor.id} value={doctor._id || doctor.id}>
                  {doctor.username} - {doctor.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Patient Name *
            </label>
            <input
              type="text"
              value={newToken.patientName}
              onChange={(e) => setNewToken({ ...newToken, patientName: e.target.value })}
              placeholder="Enter patient name"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Patient Phone
            </label>
            <input
              type="tel"
              value={newToken.patientPhone}
              onChange={(e) => setNewToken({ ...newToken, patientPhone: e.target.value })}
              placeholder="Enter phone number"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Patient Email (for tracking link)
            </label>
            <input
              type="email"
              value={newToken.patientEmail}
              onChange={(e) => setNewToken({ ...newToken, patientEmail: e.target.value })}
              placeholder="Enter email (optional)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <Button
              variant="ghost"
              fullWidth
              onClick={() => setShowCreateModal(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={handleCreateToken}
              disabled={actionLoading}
            >
              {actionLoading ? 'Creating...' : 'Create Token'}
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};