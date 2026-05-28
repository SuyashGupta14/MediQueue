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
  },

  // Google Login for clinic owners/staff
  googleLogin: async (idToken) => {
    const response = await axiosInstance.post('/api/users/google-login', { idToken });
    return response.data;
  },

  // Forgot password for clinic owners/staff
  forgotPassword: async (email) => {
    const response = await axiosInstance.post('/api/users/forgot-password', { email });
    return response.data;
  },

  // Verify OTP for clinic owners/staff
  verifyOTP: async (email, otp) => {
    const response = await axiosInstance.post('/api/users/verify-otp', { email, otp });
    return response.data;
  },

  // Reset password for clinic owners/staff
  resetPassword: async (email, password) => {
    const response = await axiosInstance.post('/api/users/reset-password', { email, password });
    return response.data;
  },

  // Google Login for patients
  patientGoogleLogin: async (idToken) => {
    const response = await axiosInstance.post('/api/patient-auth/google-login', { idToken });
    return response.data;
  },

  // Forgot password for patients
  patientForgotPassword: async (email) => {
    const response = await axiosInstance.post('/api/patient-auth/forgot-password', { email });
    return response.data;
  },

  // Verify OTP for patients
  patientVerifyOTP: async (email, otp) => {
    const response = await axiosInstance.post('/api/patient-auth/verify-otp', { email, otp });
    return response.data;
  },

  // Reset password for patients
  patientResetPassword: async (email, password) => {
    const response = await axiosInstance.post('/api/patient-auth/reset-password', { email, password });
    return response.data;
  }
};
