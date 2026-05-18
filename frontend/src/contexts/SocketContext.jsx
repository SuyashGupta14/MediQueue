import React, { createContext, useContext, useEffect, useState } from 'react';
import io from 'socket.io-client';

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Initialize socket with credentials (httpOnly cookies will be included automatically)
    const newSocket = io(import.meta.env.VITE_API_URL || 'http://localhost:5000', {
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
    });

    newSocket.on('connect', () => {
      console.log('Socket connected:', newSocket.id);
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('Socket disconnected');
      setIsConnected(false);
    });

    newSocket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
    });

    // Log received events (dev mode only)
    if (import.meta.env.DEV) {
      newSocket.onAny((event, ...args) => {
        console.log('[Socket Event]', event, args);
      });
    }

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  const subscribeToTracking = (trackingSlug) => {
    if (socket && isConnected) {
      socket.emit('track:subscribe', trackingSlug); // plain string — backend expects this
      console.log('Subscribed to tracking:', trackingSlug);
    }
  };

  const unsubscribeFromTracking = (trackingSlug) => {
    if (socket && isConnected) {
      socket.emit('track:unsubscribe', trackingSlug); // plain string
      console.log('Unsubscribed from tracking:', trackingSlug);
    }
  };

  const value = {
    socket,
    isConnected,
    subscribeToTracking,
    unsubscribeFromTracking,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};
