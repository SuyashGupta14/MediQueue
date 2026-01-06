import axiosInstance from '../utils/axios';

export const userService = {
  // Get users by role (for admin/receptionist to get doctors/patients list)
  getUsersByRole: async (role) => {
    try {
      // Try receptionist route first (for receptionist users)
      const response = await axiosInstance.get('/api/receptionist/users', {
        params: { role }
      });
      return response.data;
    } catch (error) {
      // If receptionist route fails (403 or 404), try admin route (for admin users)
      try {
        const response = await axiosInstance.get('/api/admin/users', {
          params: { role }
        });
        return response.data;
      } catch (adminError) {
        // If both fail, return error
        console.error(`Failed to fetch users by role ${role}:`, adminError);
        return {
          success: false,
          message: adminError.response?.data?.message || 'Failed to fetch users',
          data: []
        };
      }
    }
  },

  // Get all users (admin only)
  // NOTE: This endpoint needs to be implemented in the backend
  getAllUsers: async () => {
    try {
      const response = await axiosInstance.get('/api/admin/users');
      return response.data;
    } catch (error) {
      console.warn('getAllUsers endpoint not implemented');
      return {
        success: false,
        message: 'Endpoint not implemented. Please add GET /api/admin/users route in backend.',
        data: []
      };
    }
  }
};

