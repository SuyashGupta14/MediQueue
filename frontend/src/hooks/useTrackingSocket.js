import { useEffect, useState } from 'react';
import { useSocket } from '../contexts/SocketContext';

/**
 * Hook for real-time patient token tracking (public)
 * Used by TokenTrackingPage (no authentication required)
 * 
 * Listens to:
 * - tracking:updated: real-time queue position, status, wait time updates
 */
export const useTrackingSocket = (trackingSlug, onTrackingUpdated) => {
  const { socket, isConnected, subscribeToTracking, unsubscribeFromTracking } = useSocket();
  const [trackingData, setTrackingData] = useState(null);
  const [isSubscribed, setIsSubscribed] = useState(false);

  // Subscribe to tracking updates when component mounts or slug changes
  useEffect(() => {
    if (!socket || !isConnected || !trackingSlug) return;

    subscribeToTracking(trackingSlug);
    setIsSubscribed(true);

    return () => {
      unsubscribeFromTracking(trackingSlug);
      setIsSubscribed(false);
    };
  }, [socket, isConnected, trackingSlug, subscribeToTracking, unsubscribeFromTracking]);

  // Listen for tracking updates
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleTrackingUpdated = (payload) => {
      console.log('📍 Tracking updated:', payload);
      setTrackingData(payload.data);
      onTrackingUpdated?.(payload.data);
    };

    socket.on('tracking:updated', handleTrackingUpdated);

    return () => {
      socket.off('tracking:updated', handleTrackingUpdated);
    };
  }, [socket, isConnected, onTrackingUpdated]);

  return {
    socket,
    isConnected,
    trackingData,
    isSubscribed,
    setTrackingData,
  };
};
