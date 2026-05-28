// src/pages/auth/LoginPage.jsx

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Mail, Lock, ArrowLeft } from 'lucide-react';
import { authService } from '../../services/authService';
import { Button } from '../../components/common/Button';
import { ROUTES } from '../../utils/constants';
import { useAuth } from '../../contexts/AuthContext';
import { GoogleLogin } from '@react-oauth/google';

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login: setAuthUser, user, isAuthenticated } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (isAuthenticated && user) {
      const dashboardRoutes = {
        CLINIC_OWNER: ROUTES.CLINIC_OWNER_DASHBOARD,
        DOCTOR: ROUTES.DOCTOR_DASHBOARD,
        PATIENT: ROUTES.PATIENT_DASHBOARD,
        RECEPTIONIST: ROUTES.RECEPTIONIST_DASHBOARD,
        ADMIN: ROUTES.ADMIN_DASHBOARD,
      };
      navigate(dashboardRoutes[user.role] || ROUTES.HOME, { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleLoginSuccess = (userData) => {
    // Update auth context with user data (cookie is already set by backend)
    setAuthUser(userData);

    // Navigate to appropriate dashboard
    const dashboardRoutes = {
      CLINIC_OWNER: ROUTES.CLINIC_OWNER_DASHBOARD,
      DOCTOR: ROUTES.DOCTOR_DASHBOARD,
      PATIENT: ROUTES.PATIENT_DASHBOARD,
      RECEPTIONIST: ROUTES.RECEPTIONIST_DASHBOARD,
      ADMIN: ROUTES.ADMIN_DASHBOARD,
    };

    navigate(dashboardRoutes[userData.role] || ROUTES.HOME);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await authService.login(formData);

      console.log('Login response:', response);

      if (!response || !response.success) {
        throw new Error(response?.message || 'Login failed');
      }

      if (!response.user) {
        throw new Error('User data not received');
      }

      handleLoginSuccess(response.user);
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.message || err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    try {
      const response = await authService.googleLogin(credentialResponse.credential);
      if (!response || !response.success) {
        throw new Error(response?.message || 'Google Sign-In failed');
      }
      handleLoginSuccess(response.user);
    } catch (err) {
      console.error('Google login error:', err);
      setError(err.response?.data?.message || err.message || 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-teal-50 to-blue-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="mb-6">
          <Link to={ROUTES.HOME} className="inline-flex items-center text-teal-600 hover:text-teal-700 font-medium transition-colors">
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Home
          </Link>
        </div>
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <Activity className="w-16 h-16 text-teal-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">MediQ</h1>
          <p className="text-gray-600 mt-2">Sign in to your account</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  placeholder="doctor@example.com"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors">
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              fullWidth
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-gray-500 font-medium">Or sign in with</span>
            </div>
          </div>

          <div className="flex justify-center w-full">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError('Google Sign-In failed')}
              theme="outline"
              size="large"
              shape="pill"
              text="signin_with"
              width="320"
            />
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don't have an account?{' '}
              <Link to={ROUTES.CLINIC_SIGNUP} className="font-medium text-teal-600 hover:text-teal-700">
                Register your clinic
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};


