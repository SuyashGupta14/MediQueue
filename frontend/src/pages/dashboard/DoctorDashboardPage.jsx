// src/pages/dashboard/DoctorDashboardPage.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Clock, CheckCircle, XCircle, Key } from 'lucide-react';
import toast from 'react-hot-toast';
import { queueService } from '../../services/queueService';
import { tokenService } from '../../services/tokenService';
import { Layout } from '../../components/layout/Layout';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { ErrorMessage } from '../../components/common/ErrorMessage';
import { TokenCard } from '../../components/queue/TokenCard';
import { QueueStats } from '../../components/queue/QueueStats';
import { QueueSection } from '../../components/queue/QueueSection';
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../utils/constants';

export const DoctorDashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queueData, setQueueData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const fetchQueue = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await queueService.getDoctorQueue();
      if (response.success) {
        setQueueData(response.data);
        setLastRefresh(new Date());
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch queue data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();

    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchQueue, 30000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  // Show first-login reminder
  useEffect(() => {
    if (user?.isFirstLogin) {
      toast('🔐 Please change your temporary password for security!', {
        duration: 8000,
        icon: '⚠️'
      });
    }
  }, [user]);

  const handleStartConsultation = async (tokenId) => {
    if (actionLoading) return;

    setActionLoading(true);
    try {
      const response = await tokenService.startConsultation(tokenId);
      if (response.success) {
        await fetchQueue();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to start consultation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEndConsultation = async (tokenId) => {
    if (actionLoading) return;

    if (!confirm('Are you sure you want to end this consultation?')) {
      return;
    }

    setActionLoading(true);
    try {
      const response = await tokenService.endConsultation(tokenId);
      if (response.success) {
        await fetchQueue();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to end consultation');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !queueData) {
    return (
      <Layout user={user}>
        <Loading text="Loading your queue..." />
      </Layout>
    );
  }

  if (error && !queueData) {
    return (
      <Layout user={user}>
        <ErrorMessage message={error} onRetry={fetchQueue} />
      </Layout>
    );
  }

  return (
    <Layout user={user}>
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Doctor Dashboard</h1>
            <p className="text-gray-600 mt-1">Manage your consultations and queue</p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-500">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(ROUTES.CHANGE_PASSWORD)}
            >
              <Key className="w-4 h-4 mr-2" />
              Change Password
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchQueue}
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {queueData && <QueueStats summary={queueData.summary} />}

      {/* Current Consultation */}
      {queueData?.inProgress && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
            <Clock className="w-5 h-5 mr-2 text-blue-600" />
            Current Consultation
          </h2>
          <div className="max-w-md">
            <TokenCard
              token={queueData.inProgress}
              showActions={true}
              onEnd={handleEndConsultation}
            />
          </div>
        </div>
      )}

      {/* Waiting Queue */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
          <Clock className="w-5 h-5 mr-2 text-yellow-600" />
          Waiting Queue ({queueData?.waiting?.length || 0})
        </h2>
        {queueData?.waiting && queueData.waiting.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {queueData.waiting.map((token) => (
              <TokenCard
                key={token.tokenId}
                token={token}
                showActions={!queueData.inProgress}
                onStart={handleStartConsultation}
              />
            ))}
          </div>
        ) : (
          <Card>
            <p className="text-center text-gray-500 py-8">
              No patients waiting in queue
            </p>
          </Card>
        )}
      </div>

      {/* Completed Today */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
          <CheckCircle className="w-5 h-5 mr-2 text-green-600" />
          Completed Today ({queueData?.completed?.length || 0})
        </h2>
        {queueData?.completed && queueData.completed.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {queueData.completed.map((token) => (
              <TokenCard key={token.tokenId} token={token} />
            ))}
          </div>
        ) : (
          <Card>
            <p className="text-center text-gray-500 py-8">
              No completed consultations yet today
            </p>
          </Card>
        )}
      </div>
    </Layout>
  );
};