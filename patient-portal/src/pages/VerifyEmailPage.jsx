import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, CheckCircle } from 'lucide-react';

export const VerifyEmailPage = () => {
  const { state } = useLocation();
  const email = state?.email || 'your email';
  const verificationToken = state?.verificationToken;

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-white flex items-center justify-center p-4">
      <div className="w-full max-w-md text-center">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-10">
          <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Mail className="w-8 h-8 text-teal-600" />
          </div>
          <div className="flex items-center justify-center gap-2 text-green-600 mb-4">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium">Account created!</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-3">Verify your email</h1>
          <p className="text-gray-500 text-sm mb-2">
            We've sent a verification link to:
          </p>
          <p className="font-semibold text-gray-800 mb-6">{email}</p>
          <p className="text-gray-400 text-xs mb-8">
            Click the link in the email to activate your account. Check your spam folder if you don't see it.
          </p>

          {verificationToken && (
            <div className="mb-8 p-4 bg-teal-50 border border-teal-200 rounded-xl text-left">
              <p className="text-teal-800 text-xs font-semibold mb-1">Development Helper:</p>
              <p className="text-xs text-teal-600 mb-3">
                Since you are in development mode, you can verify your account instantly without configuring SMTP.
              </p>
              <Link
                to={`/verify/${verificationToken}`}
                className="inline-block w-full text-center px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-700 transition-colors"
              >
                Verify Account Instantly
              </Link>
            </div>
          )}

          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 bg-teal-600 text-white font-medium rounded-xl hover:bg-teal-700 transition-colors"
          >
            Go to Login
          </Link>
        </div>
      </div>
    </div>
  );
};
