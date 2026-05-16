// src/pages/dashboard/DoctorDashboardPage.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Clock, CheckCircle, Key, ChevronLeft, ChevronRight } from 'lucide-react';
import { useQueueSocket } from '../../hooks/useQueueSocket';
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
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../utils/constants';

const PAGE_SIZE = 12;

const Pagination = ({ page, total, onPrev, onNext }) => {
  const totalPages = Math.ceil(total / PAGE_SIZE);
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between mt-4 px-1">
      <span className="text-sm text-gray-500">
        Page {page} of {totalPages} &nbsp;·&nbsp; {total} total
      </span>
      <div className="flex gap-2">
        <button
          onClick={onPrev}
          disabled={page === 1}
          className="flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>
        <button
          onClick={onNext}
          disabled={page >= totalPages}
          className="flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const DoctorDashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queueData, setQueueData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [waitingPage, setWaitingPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);

  // ─── Real-time socket callbacks ───────────────────────────────────────────
  // Mirrors exactly how ReceptionistDashboardPage wires up useQueueSocket.
  // Each callback receives the raw socket payload and updates local state,
  // so both dashboards stay in sync without any manual refresh.
  useQueueSocket({
    onTokenCreated: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          waiting: [...(prev.waiting || []), payload.data],
          summary: {
            ...prev.summary,
            totalTokens: (prev.summary?.totalTokens || 0) + 1,
            waitingCount: (prev.summary?.waitingCount || 0) + 1,
          },
        };
      });
      setLastRefresh(new Date());
    },

    onConsultationStarted: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        const { startedToken } = payload.data;
        return {
          ...prev,
          inProgress: startedToken,
          waiting: (prev.waiting || []).filter(
            (t) => t.tokenId !== startedToken.tokenId
          ),
          summary: {
            ...prev.summary,
            inProgressCount: 1,
            waitingCount: Math.max(0, (prev.summary?.waitingCount || 0) - 1),
          },
        };
      });
      setLastRefresh(new Date());
    },

    onConsultationEnded: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        const { completedToken, nextToken } = payload.data;
        return {
          ...prev,
          inProgress: nextToken || null,
          completed: [...(prev.completed || []), completedToken],
          waiting: nextToken
            ? (prev.waiting || []).filter((t) => t.tokenId !== nextToken.tokenId)
            : prev.waiting,
          summary: {
            ...prev.summary,
            inProgressCount: nextToken ? 1 : 0,
            completedCount: (prev.summary?.completedCount || 0) + 1,
            waitingCount: nextToken
              ? Math.max(0, (prev.summary?.waitingCount || 0) - 1)
              : prev.summary?.waitingCount || 0,
          },
        };
      });
      setLastRefresh(new Date());
    },

    onTokenCancelled: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          waiting: (prev.waiting || []).filter(
            (t) => t.tokenId !== payload.data.tokenId
          ),
          summary: {
            ...prev.summary,
            totalTokens: Math.max(0, (prev.summary?.totalTokens || 0) - 1),
            waitingCount: Math.max(0, (prev.summary?.waitingCount || 0) - 1),
          },
        };
      });
      setLastRefresh(new Date());
    },

    onMetricsUpdated: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          summary: { ...prev.summary, ...payload.data },
        };
      });
    },
  });
  // ─────────────────────────────────────────────────────────────────────────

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
  }, [fetchQueue]);

  // Show first-login reminder
  useEffect(() => {
    if (user?.isFirstLogin) {
      toast('🔐 Please change your temporary password for security!', {
        duration: 8000,
        icon: '⚠️',
      });
    }
  }, [user]);

  const handleStartConsultation = async (tokenId) => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const response = await tokenService.startConsultation(tokenId);
      // Socket event `consultation:started` will update both dashboards
      // in real time. fetchQueue() here is just a safety fallback.
      if (!response.success) {
        throw new Error(response.message || 'Failed to start consultation');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to start consultation');
      // Re-fetch to restore consistent state on error
      await fetchQueue();
    } finally {
      setActionLoading(false);
    }
  };

  const handleEndConsultation = async (tokenId) => {
    if (actionLoading) return;
    if (!confirm('Are you sure you want to end this consultation?')) return;

    setActionLoading(true);
    try {
      const response = await tokenService.endConsultation(tokenId);
      // Socket event `consultation:ended` will update both dashboards
      // in real time. fetchQueue() here is just a safety fallback.
      if (!response.success) {
        throw new Error(response.message || 'Failed to end consultation');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to end consultation');
      // Re-fetch to restore consistent state on error
      await fetchQueue();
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
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {queueData.waiting
                .slice((waitingPage - 1) * PAGE_SIZE, waitingPage * PAGE_SIZE)
                .map((token) => (
                  <TokenCard
                    key={token.tokenId}
                    token={token}
                    showActions={!queueData.inProgress}
                    onStart={handleStartConsultation}
                  />
                ))}
            </div>
            <Pagination
              page={waitingPage}
              total={queueData.waiting.length}
              onPrev={() => setWaitingPage((p) => p - 1)}
              onNext={() => setWaitingPage((p) => p + 1)}
            />
          </>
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
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {queueData.completed
                .slice((completedPage - 1) * PAGE_SIZE, completedPage * PAGE_SIZE)
                .map((token) => (
                  <TokenCard key={token.tokenId} token={token} />
                ))}
            </div>
            <Pagination
              page={completedPage}
              total={queueData.completed.length}
              onPrev={() => setCompletedPage((p) => p - 1)}
              onNext={() => setCompletedPage((p) => p + 1)}
            />
          </>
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
