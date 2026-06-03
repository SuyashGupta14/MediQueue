import axiosInstance from '../utils/axios';

export const bookingService = {
  // GET /api/receptionist/appointment-requests
  getClinicRequests: async () => {
    const response = await axiosInstance.get('/api/receptionist/appointment-requests');
    return response.data;
  },

  // PATCH /api/receptionist/appointment-requests/:id/approve
  approveRequest: async (id) => {
    const response = await axiosInstance.patch(`/api/receptionist/appointment-requests/${id}/approve`);
    return response.data;
  },

  // PATCH /api/receptionist/appointment-requests/:id/reject
  rejectRequest: async (id, reason) => {
    const response = await axiosInstance.patch(`/api/receptionist/appointment-requests/${id}/reject`, { reason });
    return response.data;
  },

  // PATCH /api/receptionist/appointment-requests/:id/create-token
  createTokenFromRequest: async (id, doctorId) => {
    const response = await axiosInstance.patch(`/api/receptionist/appointment-requests/${id}/create-token`, { doctorId });
    return response.data;
  },

  // PATCH /api/receptionist/queue/reorder
  reorderQueue: async (tokenId, newPosition, doctorId, date) => {
    const response = await axiosInstance.patch('/api/receptionist/queue/reorder', {
      tokenId, newPosition, doctorId, date
    });
    return response.data;
  },

  // PATCH /api/receptionist/queue/reset-order
  resetQueueOrder: async (doctorId, date) => {
    const response = await axiosInstance.patch('/api/receptionist/queue/reset-order', {
      doctorId, date
    });
    return response.data;
  }
};
