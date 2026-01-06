// src/App.jsx

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { DoctorDashboardPage } from './pages/dashboard/DoctorDashboardPage';
import { PatientDashboardPage } from './pages/dashboard/PatientDashboardPage';
import { ReceptionistDashboardPage } from './pages/dashboard/ReceptionistDashboardPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { HomePage } from './pages/HomePage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ROUTES, ROLES } from './utils/constants';

function App() {
  return (
    <Routes>
        {/* Public Routes */}
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.SIGNUP} element={<SignupPage />} />
        
        {/* Protected Routes */}
        <Route
          path={ROUTES.PROFILE}
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        
        <Route
          path={ROUTES.DOCTOR_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
              <DoctorDashboardPage />
            </ProtectedRoute>
          }
        />
        
        <Route
          path={ROUTES.PATIENT_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
              <PatientDashboardPage />
            </ProtectedRoute>
          }
        />
        
        <Route
          path={ROUTES.RECEPTIONIST_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
              <ReceptionistDashboardPage />
            </ProtectedRoute>
          }
        />
        
        {/* Fallback */}
        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
    </Routes>
  );
}

export default App;





