import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ArrowLeft, KeyRound, Activity, AlertCircle, RefreshCw } from 'lucide-react';
import { authService } from '../../services/authService';
import { Button } from '../../components/common/Button';
import { ROUTES } from '../../utils/constants';

export const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState(1); // 1 = Request OTP, 2 = Verify OTP
  const [otp, setOtp] = useState(new Array(6).fill(''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const inputRefs = [
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
  ];

  // Countdown timer for code requests throttling
  useEffect(() => {
    let interval;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Request OTP from backend
  const handleRequestOTP = async (e) => {
    if (e) e.preventDefault();
    if (!email) return;

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const response = await authService.forgotPassword(email);
      if (response && response.success) {
        setSuccessMessage('A 6-digit verification code has been sent to your email.');
        setStep(2);
        setResendTimer(60); // Start 60-second request cooldown
      } else {
        throw new Error(response?.message || 'Failed to send OTP. Please try again.');
      }
    } catch (err) {
      console.error('Request OTP error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Keyboard navigation for OTP blocks
  const handleOtpChange = (element, index) => {
    const value = element.value;
    if (isNaN(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Automatically shift focus forward
    if (value !== '' && index < 5) {
      inputRefs[index + 1].current.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    // Automatically shift focus backward
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs[index - 1].current.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').trim();
    if (pasteData.length === 6 && /^\d+$/.test(pasteData)) {
      const pasteArray = pasteData.split('');
      setOtp(pasteArray);
      inputRefs[5].current.focus();
    }
  };

  // Verify OTP
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    const otpCode = otp.join('');
    if (otpCode.length < 6) {
      setError('Please enter all 6 digits of the OTP.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await authService.verifyOTP(email, otpCode);
      if (response && response.success) {
        navigate('/reset-password', {
          state: { email, verified: true }
        });
      } else {
        throw new Error(response?.message || 'Invalid or expired OTP.');
      }
    } catch (err) {
      console.error('Verify OTP error:', err);
      setError(err.response?.data?.message || err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-teal-50 to-blue-50 flex items-center justify-center px-4 relative overflow-hidden">
      {/* Decorative gradients */}
      <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-teal-100/40 blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-blue-100/40 blur-3xl pointer-events-none"></div>

      <div className="max-w-md w-full relative z-10">
        <div className="mb-6">
          <button
            type="button"
            onClick={() => {
              if (step === 2) {
                setStep(1);
                setOtp(new Array(6).fill(''));
                setError('');
                setSuccessMessage('');
              } else {
                navigate(ROUTES.LOGIN);
              }
            }}
            className="inline-flex items-center text-teal-600 hover:text-teal-700 font-semibold transition-colors cursor-pointer text-sm group"
          >
            <ArrowLeft className="w-4 h-4 mr-2 transform group-hover:-translate-x-1 transition-transform" />
            {step === 2 ? 'Change email address' : 'Back to login'}
          </button>
        </div>

        <div className="text-center mb-8 animate-fade-in">
          <div className="flex justify-center mb-3">
            <div className="p-3 bg-white rounded-2xl shadow-xs border border-teal-50">
              <Activity className="w-10 h-10 text-teal-600 animate-pulse" />
            </div>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">MediQ</h1>
          <p className="text-sm text-gray-500 mt-2 font-medium">Healthcare Queue Management System</p>
        </div>

        <div className="bg-white/80 border border-white rounded-2xl shadow-xl p-8 backdrop-blur-md">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-gray-900">
              {step === 1 ? 'Password Recovery' : 'Enter Verification Code'}
            </h2>
            <p className="text-xs text-gray-500 mt-1 font-medium">
              {step === 1 
                ? 'Request a secure verification code to reset your credentials' 
                : 'Confirm the OTP sent to your account email'}
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs mb-5 flex items-start shadow-xs">
              <AlertCircle className="w-4 h-4 mr-2 shrink-0 mt-0.5" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="bg-teal-50 border border-teal-100 text-teal-800 px-4 py-3 rounded-xl text-xs mb-5 flex items-start shadow-xs">
              <Activity className="w-4 h-4 mr-2 shrink-0 mt-0.5 text-teal-600" />
              <span className="font-semibold">{successMessage}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestOTP} className="space-y-6">
              <div className="relative">
                <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wider">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all outline-hidden text-sm font-medium"
                    placeholder="doctor@example.com"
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
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Sending Code...
                  </span>
                ) : (
                  'Send Verification Code'
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-6">
              <div className="text-center bg-gray-50/50 rounded-2xl p-4 border border-gray-100">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-teal-50 text-teal-600 mb-2">
                  <KeyRound className="w-5 h-5" />
                </div>
                <p className="text-xs text-gray-600 font-medium">
                  We sent a 6-digit code to <br />
                  <span className="text-gray-900 font-bold block mt-1">{email}</span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-3 text-center uppercase tracking-wider">
                  Enter 6-Digit Code
                </label>
                <div className="flex justify-between gap-2 max-w-xs mx-auto" onPaste={handlePaste}>
                  {otp.map((data, index) => (
                    <input
                      key={index}
                      type="text"
                      maxLength="1"
                      ref={inputRefs[index]}
                      value={data}
                      onChange={(e) => handleOtpChange(e.target, index)}
                      onKeyDown={(e) => handleKeyDown(e, index)}
                      className="w-11 h-12 text-center border-2 border-gray-200 rounded-xl focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 text-lg font-bold outline-hidden transition-all bg-gray-50/30 focus:bg-white text-gray-900"
                    />
                  ))}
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
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Verifying...
                  </span>
                ) : (
                  'Verify Code'
                )}
              </Button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => handleRequestOTP(null)}
                  disabled={loading || resendTimer > 0}
                  className="text-xs font-semibold text-teal-600 hover:text-teal-700 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors inline-flex items-center cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                  {resendTimer > 0 
                    ? `Resend code in ${resendTimer}s` 
                    : 'Resend Verification Code'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
