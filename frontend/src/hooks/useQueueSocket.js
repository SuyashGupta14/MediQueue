import { useEffect, useState } from 'react';
import { useSocket } from '../contexts/SocketContext';

/**
 * Hook for real-time queue updates
 * Used by DoctorDashboard, ReceptionistDashboard, AdminDashboard
 * 
 * Listens to:
 * - token:created: new token in queue
 * - consultation:started: token moved to in-progress
 * - consultation:ended: consultation completed, next token promoted
 * - token:cancelled: token deleted/cancelled
 * - metrics:updated: queue statistics and performance metrics
 */
export const useQueueSocket = (callbacks = {}) => {
  const { socket, isConnected } = useSocket();
  const [queueData, setQueueData] = useState(null);
  const [metricsData, setMetricsData] = useState(null);

  const {
    onTokenCreated,
    onConsultationStarted,
    onConsultationEnded,
    onTokenCancelled,
    onMetricsUpdated,
  } = callbacks;

  useEffect(() => {
    if (!socket || !isConnected) return;

    // Token created - add to waiting queue
    const handleTokenCreated = (payload) => {
      console.log('🎫 Token created:', payload);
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
      onTokenCreated?.(payload);
    };

    // Consultation started - move token from waiting to in-progress
    const handleConsultationStarted = (payload) => {
      console.log('🏥 Consultation started:', payload);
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
      onConsultationStarted?.(payload);
    };

    // Consultation ended - move to completed, promote next token
    const handleConsultationEnded = (payload) => {
      console.log('✅ Consultation ended:', payload);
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
      onConsultationEnded?.(payload);
    };

    // Token cancelled - remove from queue
    const handleTokenCancelled = (payload) => {
      console.log('❌ Token cancelled:', payload);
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
      onTokenCancelled?.(payload);
    };

    // Metrics updated - performance stats, wait times, etc.
    const handleMetricsUpdated = (payload) => {
      console.log('📊 Metrics updated:', payload);
      setMetricsData(payload.data);
      onMetricsUpdated?.(payload);
    };

    socket.on('token:created', handleTokenCreated);
    socket.on('consultation:started', handleConsultationStarted);
    socket.on('consultation:ended', handleConsultationEnded);
    socket.on('token:cancelled', handleTokenCancelled);
    socket.on('metrics:updated', handleMetricsUpdated);

    return () => {
      socket.off('token:created', handleTokenCreated);
      socket.off('consultation:started', handleConsultationStarted);
      socket.off('consultation:ended', handleConsultationEnded);
      socket.off('token:cancelled', handleTokenCancelled);
      socket.off('metrics:updated', handleMetricsUpdated);
    };
  }, [socket, isConnected, onTokenCreated, onConsultationStarted, onConsultationEnded, onTokenCancelled, onMetricsUpdated]);

  return {
    socket,
    isConnected,
    queueData,
    metricsData,
    setQueueData,
    setMetricsData,
  };
};
