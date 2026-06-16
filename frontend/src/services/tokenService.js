import axiosInstance from '../utils/axios';

export const tokenService = {
  // Create a new token for walk-in patient (receptionist only)
  createToken: async (doctorId, patientInfo) => {
    try {
      const response = await axiosInstance.post('/api/receptionist/tokens', {
        doctorId,
        patientName: patientInfo.name,
        patientPhone: patientInfo.phone,
        patientEmail: patientInfo.email,
        isEmergency: patientInfo.isEmergency || false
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

  cancelToken: async (tokenId, cancelReason = '', role = 'receptionist') => {
    try {
      const prefix = role.toLowerCase();
      const response = await axiosInstance.patch(`/api/${prefix}/tokens/${tokenId}/cancel`, {
        cancelReason
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};
