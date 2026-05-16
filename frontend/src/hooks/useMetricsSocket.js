import { useEffect, useState } from 'react';
import { useSocket } from '../contexts/SocketContext';

/**
 * Hook for real-time dashboard metrics
 * Used by AdminDashboard, ClinicOwnerDashboard for high-level clinic statistics
 * 
 * Listens to:
 * - metrics:updated: clinic-wide stats (token counts, wait times, performance metrics)
 */
export const useMetricsSocket = (onMetricsUpdated) => {
  const { socket, isConnected } = useSocket();
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleMetricsUpdate = (payload) => {
      console.log('📊 Metrics updated:', payload);
      setMetrics(payload.data);
      onMetricsUpdated?.(payload.data);
    };

    socket.on('metrics:updated', handleMetricsUpdate);

    return () => {
      socket.off('metrics:updated', handleMetricsUpdate);
    };
  }, [socket, isConnected, onMetricsUpdated]);

  return { metrics, isConnected };
};
