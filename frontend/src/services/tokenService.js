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

  // Cancel token (role-based)
  cancelToken: async (tokenId, role, cancelReason = '') => {
    try {
      const basePath =
        role === 'RECEPTIONIST'
          ? '/api/receptionist'
          : role === 'PATIENT'
          ? '/api/patient'
          : role === 'DOCTOR'
          ? '/api/doctor'
          : '';

      const response = await axiosInstance.patch(
        `${basePath}/tokens/${tokenId}/cancel`,
        { cancelReason }
      );
      
      // Return response.data to match the pattern of other methods
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};