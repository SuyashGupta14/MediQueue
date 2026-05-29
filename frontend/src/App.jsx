// src/App.jsx

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from './pages/auth/LoginPage';
import { ClinicSignupPage } from './pages/auth/ClinicSignupPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { ClinicOwnerDashboardPage } from './pages/dashboard/ClinicOwnerDashboardPage';
import { DoctorDashboardPage } from './pages/dashboard/DoctorDashboardPage';
import { PatientDashboardPage } from './pages/dashboard/PatientDashboardPage';
import { ReceptionistDashboardPage } from './pages/dashboard/ReceptionistDashboardPage';
import { AdminDashboardPage } from './pages/dashboard/AdminDashboardPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { HomePage } from './pages/HomePage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ROLES } from './utils/constants';
import { PricingPage } from './pages/subscription/PricingPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';
import { TokenTrackingPage } from './pages/tracking/TokenTrackingPage';
import ClinicDetailsPage from './pages/dashboard/Clinicdetailspage';
import { TransactionsPage } from './pages/dashboard/TransactionsPage';
import { TokenRecordsPage } from './pages/dashboard/TokenRecordsPage';
import { ClinicSettingsPage } from './pages/dashboard/ClinicSettingsPage';
import { ClinicOwnerAnalyticsPage } from './pages/dashboard/ClinicOwnerAnalyticsPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';


function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup/clinic" element={<ClinicSignupPage />} />
      <Route path="/verify/:token" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Protected Routes */}
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clinic-owner/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CLINIC_OWNER]}>
            <ClinicOwnerDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clinic-owner/analytics"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CLINIC_OWNER]}>
            <ClinicOwnerAnalyticsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clinic-owner/transactions"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CLINIC_OWNER]}>
            <TransactionsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clinic-owner/records"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CLINIC_OWNER]}>
            <TokenRecordsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/clinic-owner/settings"
        element={
          <ProtectedRoute allowedRoles={[ROLES.CLINIC_OWNER]}>
            <ClinicSettingsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/clinics/:clinicId"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <ClinicDetailsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/doctor/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
            <DoctorDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/patient/dashboard"
        element={<PatientDashboardPage />}
      />

      <Route
        path="/receptionist/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
            <ReceptionistDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route path="/change-password" element={
        <ProtectedRoute>
          <ChangePasswordPage />
        </ProtectedRoute>
      } />
      <Route
        path="/pricing"
        element={<PricingPage />}
      />

      {/* Public Tracking Route - No Auth */}
      <Route path="/track/:slug" element={<TokenTrackingPage />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
