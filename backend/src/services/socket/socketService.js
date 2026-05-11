import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { ROLES } from '../../utils/roles.js';

/**
 * Socket.io Service for MediQueue
 * Manages real-time connections, rooms, and event broadcasting
 */

let io = null;

/**
 * Initialize Socket.io with the HTTP server
 */
export const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    // Production settings
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.query.token;
      
      if (!token) {
        // Allow public connections (for tracking) without token
        socket.user = null;
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: decoded.id,
        role: decoded.role,
        clinicId: decoded.clinicId,
      };
      
      next();
    } catch (error) {
      // Don't block connection for invalid tokens on public routes
      // Controllers will handle authorization
      socket.user = null;
      next();
    }
  });

  io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}, User: ${socket.user?.id || 'anonymous'}`);

    // Join clinic room for authenticated users
    if (socket.user?.clinicId) {
      socket.join(`clinic:${socket.user.clinicId}`);
    }

    // Join doctor room for doctors
    if (socket.user?.role === ROLES.DOCTOR) {
      socket.join(`doctor:${socket.user.id}`);
    }

    // Public tracking room
    socket.on('track:subscribe', (trackingSlug) => {
      if (trackingSlug) {
        socket.join(`track:${trackingSlug}`);
      }
    });

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      console.log(`Client disconnected: ${socket.id}, Reason: ${reason}`);
    });
  });

  return io;
};

/**
 * Get the io instance (for use in controllers)
 */
export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized. Call initializeSocket first.');
  }
  return io;
};

/**
 * Broadcast token creation event
 */
export const broadcastTokenCreated = (clinicId, doctorId, tokenData) => {
  const ioInstance = getIO();
  
  // Broadcast to clinic room (admins, receptionists, clinic owners)
  ioInstance.to(`clinic:${clinicId}`).emit('token:created', {
    type: 'TOKEN_CREATED',
    data: tokenData,
    doctorId,
    timestamp: new Date().toISOString(),
  });

  // Broadcast to specific doctor's room
  ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
    type: 'QUEUE_UPDATED',
    action: 'TOKEN_CREATED',
    data: tokenData,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Broadcast consultation started event
 */
export const broadcastConsultationStarted = (clinicId, doctorId, tokenData, nextTokenData = null) => {
  const ioInstance = getIO();
  
  const payload = {
    type: 'CONSULTATION_STARTED',
    data: {
      startedToken: tokenData,
      nextToken: nextTokenData,
    },
    doctorId,
    timestamp: new Date().toISOString(),
  };

  ioInstance.to(`clinic:${clinicId}`).emit('consultation:started', payload);
  ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
    ...payload,
    type: 'QUEUE_UPDATED',
    action: 'CONSULTATION_STARTED',
  });
};

/**
 * Broadcast consultation ended event
 */
export const broadcastConsultationEnded = (clinicId, doctorId, completedToken, nextToken, doctorMetrics) => {
  const ioInstance = getIO();
  
  const payload = {
    type: 'CONSULTATION_ENDED',
    data: {
      completedToken,
      nextToken,
      doctorMetrics,
    },
    doctorId,
    timestamp: new Date().toISOString(),
  };

  ioInstance.to(`clinic:${clinicId}`).emit('consultation:ended', payload);
  ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
    ...payload,
    type: 'QUEUE_UPDATED',
    action: 'CONSULTATION_ENDED',
  });
};

/**
 * Broadcast token cancellation event
 */
export const broadcastTokenCancelled = (clinicId, doctorId, cancelledTokenData) => {
  const ioInstance = getIO();
  
  const payload = {
    type: 'TOKEN_CANCELLED',
    data: cancelledTokenData,
    doctorId,
    timestamp: new Date().toISOString(),
  };

  ioInstance.to(`clinic:${clinicId}`).emit('token:cancelled', payload);
  ioInstance.to(`doctor:${doctorId}`).emit('queue:updated', {
    ...payload,
    type: 'QUEUE_UPDATED',
    action: 'TOKEN_CANCELLED',
  });
};

/**
 * Broadcast queue update for public tracking
 */
export const broadcastTrackingUpdate = (trackingSlug, trackingData) => {
  const ioInstance = getIO();
  
  ioInstance.to(`track:${trackingSlug}`).emit('tracking:updated', {
    type: 'TRACKING_UPDATED',
    data: trackingData,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Broadcast clinic-wide metrics update
 */
export const broadcastMetricsUpdate = (clinicId, metrics) => {
  const ioInstance = getIO();
  
  ioInstance.to(`clinic:${clinicId}`).emit('metrics:updated', {
    type: 'METRICS_UPDATED',
    data: metrics,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Broadcast to specific patient's socket (if online)
 */
export const notifyPatient = (patientId, event, data) => {
  const ioInstance = getIO();
  
  // Find sockets belonging to this patient and emit
  const sockets = Array.from(ioInstance.sockets.sockets.values());
  const patientSockets = sockets.filter(
    (socket) => socket.user?.id === patientId
  );
  
  patientSockets.forEach((socket) => {
    socket.emit(event, data);
  });
};
