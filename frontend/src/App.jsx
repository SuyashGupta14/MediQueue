import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './components/Home';
import Login from './components/Login';
import Signup from './components/Signup';
import Dashboard from './components/Dashboard';
import UpdateProfile from './components/UpdateProfile';
import Profile from './components/Profile';
import ProfileDetails from './components/ProfileDetails';
import ProtectedRoute from './components/ProtectedRoute';
import RoleBasedRoute from './components/RoleBasedRoute';
import AdminDashboard from './components/AdminDashboard';
import ReceptionistDashboard from './components/ReceptionistDashboard';
import DoctorDashboard from './components/DoctorDashboard';
import PatientDashboard from './components/PatientDashboard';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <UpdateProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile/:id"
        element={
          <ProtectedRoute>
            <ProfileDetails />
          </ProtectedRoute>
        }
      />
      {/* Role-based dashboard routes */}
      <Route
        path="/admin/dashboard"
        element={
          <RoleBasedRoute allowedRoles={['ADMIN']}>
            <AdminDashboard />
          </RoleBasedRoute>
        }
      />
      <Route
        path="/receptionist/dashboard"
        element={
          <RoleBasedRoute allowedRoles={['RECEPTIONIST']}>
            <ReceptionistDashboard />
          </RoleBasedRoute>
        }
      />
      <Route
        path="/doctor/dashboard"
        element={
          <RoleBasedRoute allowedRoles={['DOCTOR']}>
            <DoctorDashboard />
          </RoleBasedRoute>
        }
      />
      <Route
        path="/patient/dashboard"
        element={
          <RoleBasedRoute allowedRoles={['PATIENT']}>
            <PatientDashboard />
          </RoleBasedRoute>
        }
      />
      {/* Catch-all route for invalid URLs - redirect to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;