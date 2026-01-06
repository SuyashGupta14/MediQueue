import axiosInstance from '../utils/axios';

export const authService = {
  // Sign up a new user
  signup: async (userData) => {
    const response = await axiosInstance.post('/api/users/signup', userData);
    return response.data;
  },

  // Login user (cookie-based auth)
  login: async (credentials) => {
    const response = await axiosInstance.post('/api/users/login', credentials);
    return response.data;
  },

  // Logout user
  logout: async () => {
    await axiosInstance.get('/api/users/logout');
  },

  // Get current logged-in user
  getUserProfile: async () => {
    const response = await axiosInstance.get('/api/users/me');
    return response.data;
  }
};
