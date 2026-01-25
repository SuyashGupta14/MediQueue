import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES, ROLES } from '../../utils/constants';

// Map roles to their dashboards
const getDashboardRoute = (role) => {
  const routes = {
    [ROLES.CLINIC_OWNER]: ROUTES.CLINIC_OWNER_DASHBOARD,
    [ROLES.DOCTOR]: ROUTES.DOCTOR_DASHBOARD,
    [ROLES.RECEPTIONIST]: ROUTES.RECEPTIONIST_DASHBOARD,
    [ROLES.ADMIN]: ROUTES.ADMIN_DASHBOARD
  };
  return routes[role] || ROUTES.HOME;
};

export const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, isAuthenticated, loading } = useAuth();

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  // Not logged in
  if (!isAuthenticated || !user) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  // Role-based access control - redirect to user's own dashboard
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardRoute(user.role)} replace />;
  }

  return children;
};
