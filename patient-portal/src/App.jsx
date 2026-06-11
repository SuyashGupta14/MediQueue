import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { PatientAuthProvider } from './contexts/PatientAuthContext';
import { PatientProtectedRoute } from './components/PatientProtectedRoute';
import { Navbar } from './components/Navbar';

import { HomePage } from './pages/HomePage';
import { SignupPage } from './pages/SignupPage';
import { LoginPage } from './pages/LoginPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { VerifyTokenPage } from './pages/VerifyTokenPage';
import { DashboardPage } from './pages/DashboardPage';
import { ClinicSearchPage } from './pages/ClinicSearchPage';
import { ClinicDetailPage } from './pages/ClinicDetailPage';
import { MyAppointmentsPage } from './pages/MyAppointmentsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';

function App() {
  return (
    <PatientAuthProvider>
      <Navbar />
      <main>
        <Routes>
          {/* Public */}
          <Route path="/" element={<HomePage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/verify/:token" element={<VerifyTokenPage />} />
          <Route path="/clinics" element={<ClinicSearchPage />} />
          <Route path="/clinics/:slug" element={<ClinicDetailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Protected */}
          <Route
            path="/dashboard"
            element={
              <PatientProtectedRoute>
                <DashboardPage />
              </PatientProtectedRoute>
            }
          />
          <Route
            path="/appointments"
            element={
              <PatientProtectedRoute>
                <MyAppointmentsPage />
              </PatientProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <PatientProtectedRoute>
                <ProfilePage />
              </PatientProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#1e293b',
            color: '#f8fafc',
            borderRadius: '12px',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#0d9488', secondary: '#f8fafc' } },
        }}
      />
    </PatientAuthProvider>
  );
}

export default App;
