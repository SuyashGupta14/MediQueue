// src/pages/auth/LoginPage.jsx

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Mail, Lock, ArrowLeft } from 'lucide-react';
import { authService } from '../../services/authService';
import { Button } from '../../components/common/Button';
import { ROUTES } from '../../utils/constants';
import { useAuth } from '../../contexts/AuthContext';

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await authService.login(formData);

      // Debug: log the response to see what we're getting
      console.log('Login response:', response);

      if (!response || !response.success) {
        throw new Error(response?.message || 'Login failed');
      }

      if (!response.user) {
        throw new Error('User data not received');
      }

      // Update auth context with user data (cookie is already set by backend)
      setAuthUser(response.user);

      // Navigate to appropriate dashboard
      const dashboardRoutes = {
        CLINIC_OWNER: ROUTES.CLINIC_OWNER_DASHBOARD,
        DOCTOR: ROUTES.DOCTOR_DASHBOARD,
        PATIENT: ROUTES.PATIENT_DASHBOARD,
        RECEPTIONIST: ROUTES.RECEPTIONIST_DASHBOARD,
        ADMIN: ROUTES.ADMIN_DASHBOARD,
      };

      // Navigate to appropriate dashboard
      navigate(dashboardRoutes[response.user.role] || ROUTES.HOME);
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.message || err.message || 'Login failed');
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
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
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
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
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


