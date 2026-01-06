import axiosInstance from '../utils/axios';

export const tokenService = {
  // Create a new token (receptionist only)
  createToken: async (doctorId, patientId) => {
    try {
      const response = await axiosInstance.post('/api/receptionist/tokens', {
        doctorId,
        patientId
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Start consultation (doctor only)
  startConsultation: async (tokenId) => {
    try {
      const response = await axiosInstance.post(`/api/doctor/tokens/${tokenId}/start`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // End consultation (doctor only)
  endConsultation: async (tokenId) => {
    try {
      const response = await axiosInstance.post(`/api/doctor/tokens/${tokenId}/end`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  cancelToken: async (tokenId, cancelReason = '') => {
    try {
      const response = await axiosInstance.patch(`/api/tokens/${tokenId}/cancel`, {
        cancelReason
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};

