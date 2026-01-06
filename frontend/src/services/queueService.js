import axiosInstance from '../utils/axios';

export const queueService = {
  // Get doctor's queue for today
  getDoctorQueue: async () => {
    try {
      const response = await axiosInstance.get('/api/doctor/queue/today');
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get patient's token and queue position
  getPatientToken: async () => {
    try {
      const response = await axiosInstance.get('/api/patient/my-token');
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get receptionist queue (for a specific doctor and date)
  getReceptionistQueue: async (doctorId, date) => {
    try {
      const response = await axiosInstance.get('/api/receptionist/queue', {
        params: {
          doctorId,
          date
        }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};

