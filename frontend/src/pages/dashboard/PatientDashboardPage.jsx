// src/pages/dashboard/PatientDashboardPage.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Clock, User, Calendar, AlertCircle } from 'lucide-react';
import { queueService } from '../../services/queueService';
import { tokenService } from '../../services/tokenService';
import { Layout } from '../../components/layout/Layout';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';

export const PatientDashboardPage = () => {
  const [tokenData, setTokenData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  
  const user = JSON.parse(localStorage.getItem('user'));
  
  const fetchToken = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await queueService.getPatientToken();
      if (response.success) {
        setTokenData(response.data);
        setLastRefresh(new Date());
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch token data');
    } finally {
      setLoading(false);
    }
  }, []);
  
  useEffect(() => {
    fetchToken();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchToken, 30000);
    return () => clearInterval(interval);
  }, [fetchToken]);
  
  const handleCancelToken = async () => {
    if (actionLoading) return;
    
    setActionLoading(true);
    try {
      const response = await tokenService.cancelToken(
        tokenData.token.tokenId,
        cancelReason,
        'patient'
      );
      if (response.success) {
        setShowCancelModal(false);
        setCancelReason('');
        await fetchToken();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel token');
    } finally {
      setActionLoading(false);
    }
  };
  
  const getStatusColor = (status) => {
    switch (status) {
      case 'WAITING':
        return 'warning';
      case 'IN_PROGRESS':
        return 'info';
      case 'COMPLETED':
        return 'success';
      case 'CANCELLED':
        return 'danger';
      default:
        return 'default';
    }
  };
  
  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  if (loading && !tokenData) {
    return (
      <Layout user={user}>
        <Loading text="Loading your token..." />
      </Layout>
    );
  }
  
  return (
    <Layout user={user}>
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Patient Dashboard</h1>
            <p className="text-gray-600 mt-1">View your appointment status</p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-500">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchToken}
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </div>
      
      {tokenData?.token ? (
        <div className="max-w-2xl mx-auto">
          <Card className="mb-6">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-teal-100 rounded-full mb-4">
                <span className="text-4xl font-bold text-teal-600">
                  #{tokenData.token.tokenNumber}
                </span>
              </div>
              <div className="flex items-center justify-center space-x-2 mb-2">
                <h2 className="text-2xl font-bold text-gray-900">Your Token</h2>
                <Badge variant={getStatusColor(tokenData.token.status)}>
                  {tokenData.token.status}
                </Badge>
              </div>
            </div>
            
            <div className="space-y-4 mb-6">
              <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg">
                <User className="w-5 h-5 text-gray-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Doctor</p>
                  <p className="text-base font-semibold text-gray-900">
                    {tokenData.token.doctorName}
                  </p>
                  <p className="text-sm text-gray-600">{tokenData.token.doctorEmail}</p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg">
                <Calendar className="w-5 h-5 text-gray-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Appointment Date</p>
                  <p className="text-base font-semibold text-gray-900">
                    {new Date(tokenData.token.tokenDate).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </p>
                </div>
              </div>
              
              {tokenData.queuePosition && (
                <div className="flex items-start space-x-3 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <Clock className="w-5 h-5 text-yellow-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-yellow-800">Queue Position</p>
                    <p className="text-2xl font-bold text-yellow-900">
                      #{tokenData.queuePosition}
                    </p>
                    <p className="text-sm text-yellow-700 mt-1">
                      {tokenData.queuePosition === 1
                        ? "You're next!"
                        : `${tokenData.queuePosition - 1} patient(s) ahead of you`}
                    </p>
                  </div>
                </div>
              )}
              
              {tokenData.token.status === 'IN_PROGRESS' && (
                <div className="flex items-start space-x-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-blue-800">Consultation Started</p>
                    <p className="text-base text-blue-900">
                      Started at {formatTime(tokenData.token.actualStartTime)}
                    </p>
                    <p className="text-sm text-blue-700 mt-1">
                      Please proceed to the consultation room
                    </p>
                  </div>
                </div>
              )}
              
              {tokenData.token.actualEndTime && (
                <div className="flex items-start space-x-3 p-4 bg-green-50 rounded-lg">
                  <Clock className="w-5 h-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-green-500">Completed</p>
                    <p className="text-base text-green-900">
                      Ended at {formatTime(tokenData.token.actualEndTime)}
                    </p>
                  </div>
                </div>
              )}
            </div>
            
            {tokenData.token.status === 'WAITING' && (
              <Button
                variant="danger"
                fullWidth
                onClick={() => setShowCancelModal(true)}
              >
                Cancel Appointment
              </Button>
            )}
          </Card>
          
          <Card className="bg-blue-50 border-blue-200">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-900">Important Information</p>
                <p className="text-sm text-blue-800 mt-1">
                  Please arrive 10 minutes before your expected time. This page will
                  automatically refresh every 30 seconds to show your current position.
                </p>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto">
          <Card className="text-center py-12">
            <div className="flex justify-center mb-4">
              <Calendar className="w-16 h-16 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              No Active Appointment
            </h3>
            <p className="text-gray-600 mb-6">
              You don't have any active appointments for today.
            </p>
            <Button variant="primary" onClick={() => alert('Contact receptionist to book')}>
              Book an Appointment
            </Button>
          </Card>
        </div>
      )}
      
      {/* Cancel Modal */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        title="Cancel Appointment"
      >
        <div className="space-y-4">
          <p className="text-gray-700">
            Are you sure you want to cancel your appointment? This action cannot be undone.
          </p>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Reason for cancellation (optional)
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
              rows="3"
              placeholder="Please provide a reason..."
            />
          </div>
          
          <div className="flex space-x-3">
            <Button
              variant="ghost"
              fullWidth
              onClick={() => setShowCancelModal(false)}
              disabled={actionLoading}
            >
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={handleCancelToken}
              disabled={actionLoading}
            >
              {actionLoading ? 'Cancelling...' : 'Yes, Cancel'}
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};