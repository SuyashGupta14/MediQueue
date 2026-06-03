import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePatientAuth } from '../contexts/PatientAuthContext';

export const PatientProtectedRoute = ({ children }) => {
  const { patient, loading } = usePatientAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!patient) return <Navigate to="/login" replace />;

  return children;
};
