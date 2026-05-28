import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Activity, RefreshCw } from 'lucide-react';
import { authService } from '../../services/authService';
import { Button } from '../../components/common/Button';
import { ROUTES } from '../../utils/constants';

export const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;
  const verified = location.state?.verified;

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Redirect back if user directly inputs the URL without completing OTP verification
  useEffect(() => {
    if (!email || !verified) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, verified, navigate]);

  const validatePassword = () => {
    if (password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validatePassword();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await authService.resetPassword(email, password);
      if (response && response.success) {
        setSuccess(true);
      } else {
        throw new Error(response?.message || 'Failed to reset password.');
      }
    } catch (err) {
      console.error('Reset password error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // If redirected, prevent rendering form
  if (!email || !verified) {
    return null;
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-teal-50 to-blue-50 flex items-center justify-center px-4 relative overflow-hidden">
      {/* Decorative background blur objects */}
      <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-teal-100/40 blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-blue-100/40 blur-3xl pointer-events-none"></div>

      <div className="max-w-md w-full relative z-10 animate-fade-in">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-3">
            <div className="p-3 bg-white rounded-2xl shadow-xs border border-teal-50">
              <Activity className="w-10 h-10 text-teal-600 animate-pulse" />
            </div>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">MediQ</h1>
          <p className="text-sm text-gray-500 mt-2 font-medium">Healthcare Queue Management System</p>
        </div>

        <div className="bg-white/80 border border-white rounded-2xl shadow-xl p-8 backdrop-blur-md">
          {success ? (
            <div className="text-center py-4">
              <div className="flex justify-center mb-4 text-teal-500">
                <CheckCircle2 className="w-16 h-16 animate-bounce" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Password Updated</h3>
              <p className="text-sm text-gray-600 mb-6 leading-relaxed">
                Your credentials have been successfully reset. You can now use your new password to sign in.
              </p>
              <Button
                variant="primary"
                fullWidth
                onClick={() => navigate(ROUTES.LOGIN)}
              >
                Go to Sign In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="mb-2">
                <h2 className="text-xl font-bold text-gray-900">Set New Password</h2>
                <p className="text-xs text-gray-500 mt-1 font-medium">
                  Enter and confirm your new password for account: <strong className="text-gray-700 block mt-0.5">{email}</strong>
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs flex items-start shadow-xs">
                  <AlertCircle className="w-4 h-4 mr-2 shrink-0 mt-0.5" />
                  <span className="font-semibold">{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wider">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all outline-hidden text-sm font-medium"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-hidden cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-gray-400 mt-1.5 font-semibold">
                  Password must be at least 6 characters long.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wider">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError('');
                    }}
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all outline-hidden text-sm font-medium"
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
                {loading ? (
                  <span className="flex items-center justify-center font-semibold">
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Saving Password...
                  </span>
                ) : (
                  'Reset Password'
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
