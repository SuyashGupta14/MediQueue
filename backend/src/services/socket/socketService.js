import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { ROLES } from '../../utils/roles.js';

/**
 * Socket.io Service for MediQueue
 * Manages real-time connections, rooms, and event broadcasting
 */

let io = null;

/**
 * Helper: Parse JWT from httpOnly cookies
 */
const getTokenFromCookies = (cookieHeader) => {
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
    const [key, value] = cookie.trim().split('=');
    acc[key] = value;
    return acc;
  }, {});
  // Try 'token' first, then 'accessToken' for fallback
  return cookies['token'] || cookies['accessToken'];
};

/**
 * Initialize Socket.io with the HTTP server
 */
export const initializeSocket = (httpServer) => {
  const allowedOrigins = [
      process.env.FRONTEND_URL        || 'http://localhost:5173',
      process.env.PATIENT_PORTAL_URL  || 'http://localhost:5174'
  ];

  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`CORS: origin ${origin} not allowed`));
        }
      },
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
      // Debug: Log incoming headers
      const cookieHeader = socket.handshake.headers.cookie;
      console.log(`[Socket Auth] Cookie header:`, cookieHeader);
      
      // Try to get token from auth, query, or cookies (in order of priority)
      const token = 
        socket.handshake.auth.token || 
        socket.handshake.query.token ||
        getTokenFromCookies(cookieHeader);
      
      console.log(`[Socket Auth] Token found:`, !!token, `Length: ${token?.length || 0}`);
      
      if (!token) {
        // Allow public connections (for tracking) without token
        socket.user = null;
        console.log(`[Socket Auth] Connection allowed without token: ${socket.id}`);
        return next();
      }

      const decoded = jwt.verify(token, process.env.TOKEN_SECRET || process.env.JWT_SECRET);
      socket.user = {
        id: decoded.id,
        role: decoded.role,
        clinicId: decoded.clinicId,
      };
      
      console.log(`[Socket Auth] User authenticated: ${socket.user.id}, Role: ${socket.user.role}, Clinic: ${socket.user.clinicId}`);
      next();
    } catch (error) {
      // Don't block connection for invalid tokens on public routes
      // Controllers will handle authorization
      console.log(`[Socket Auth] Token verification failed: ${error.message}, allowing public access`);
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
  
  const payload = {
    type: 'TOKEN_CREATED',
    data: tokenData,
    doctorId,
    timestamp: new Date().toISOString(),
  };

  // Broadcast to clinic room (admins, receptionists, clinic owners)
  ioInstance.to(`clinic:${clinicId}`).emit('token:created', payload);

  // Broadcast to specific doctor's room
  ioInstance.to(`doctor:${doctorId}`).emit('token:created', payload);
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
  ioInstance.to(`doctor:${doctorId}`).emit('consultation:started', payload);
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
  ioInstance.to(`doctor:${doctorId}`).emit('consultation:ended', payload);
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
  ioInstance.to(`doctor:${doctorId}`).emit('token:cancelled', payload);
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
