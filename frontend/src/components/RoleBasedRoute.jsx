import React from 'react';
import { Navigate } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';

export default function RoleBasedRoute({ children, allowedRoles }) {
    const { user, loading } = useUser();

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-xl">Loading...</div>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" />;
    }

    if (!allowedRoles.includes(user.role)) {
        // Redirect to appropriate dashboard based on user's actual role
        switch (user.role) {
            case 'ADMIN':
                return <Navigate to="/admin/dashboard" />;
            case 'RECEPTIONIST':
                return <Navigate to="/receptionist/dashboard" />;
            case 'DOCTOR':
                return <Navigate to="/doctor/dashboard" />;
            case 'PATIENT':
            default:
                return <Navigate to="/patient/dashboard" />;
        }
    }

    return children;
}