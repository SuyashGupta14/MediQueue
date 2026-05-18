import { useEffect, useRef } from 'react';
import { useSocket } from '../contexts/SocketContext';

/**
 * Hook for real-time patient token tracking (public)
 * Used by TokenTrackingPage (no authentication required)
 *
 * Listens to:
 * - tracking:updated: real-time queue position, status, wait time updates
 *
 * The backend broadcasts to `track:<slug>` room when:
 * - Doctor starts a consultation  (startConsultationController)
 * - Doctor ends a consultation    (endConsultationController)
 * - Patient manually refreshes   (publicTrackingController)
 */
export const useTrackingSocket = (trackingSlug, onTrackingUpdated) => {
  const { socket, isConnected } = useSocket();

  // Stable ref to the callback so we don't re-register listeners on every render
  const callbackRef = useRef(onTrackingUpdated);
  useEffect(() => {
    callbackRef.current = onTrackingUpdated;
  });

  // Subscribe to the tracking room when connected
  useEffect(() => {
    if (!socket || !isConnected || !trackingSlug) return;

    socket.emit('track:subscribe', trackingSlug);
    console.log('[Tracking] Subscribed to room: track:', trackingSlug);

    return () => {
      socket.emit('track:unsubscribe', trackingSlug);
      console.log('[Tracking] Unsubscribed from room: track:', trackingSlug);
    };
  }, [socket, isConnected, trackingSlug]);

  // Listen for tracking:updated events
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleTrackingUpdated = (payload) => {
      console.log('[Tracking] Real-time update received:', payload);
      callbackRef.current?.(payload.data);
    };

    socket.on('tracking:updated', handleTrackingUpdated);

    return () => {
      socket.off('tracking:updated', handleTrackingUpdated);
    };
  }, [socket, isConnected]);
};
