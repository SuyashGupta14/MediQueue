// src/pages/HomePage.jsx

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Users, Calendar, Clock } from 'lucide-react';
import { ROUTES, ROLES } from '../utils/constants';
import { Button } from '../components/common/Button';

export const HomePage = () => {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  // If logged in, redirect to dashboard
  React.useEffect(() => {
    if (user) {
      const dashboardRoutes = {
        [ROLES.CLINIC_OWNER]: ROUTES.CLINIC_OWNER_DASHBOARD,
        [ROLES.DOCTOR]: ROUTES.DOCTOR_DASHBOARD,
        [ROLES.RECEPTIONIST]: ROUTES.RECEPTIONIST_DASHBOARD,
        [ROLES.ADMIN]: ROUTES.ADMIN_DASHBOARD
      };
      const route = dashboardRoutes[user.role];
      if (route) {
        navigate(route);
      }
    }
  }, [user, navigate]);

  const features = [
    {
      icon: <Users className="w-12 h-12" />,
      title: 'Patient Management',
      description: 'Easy token-based queue system for patients'
    },
    {
      icon: <Calendar className="w-12 h-12" />,
      title: 'Smart Scheduling',
      description: 'Automated appointment scheduling and management'
    },
    {
      icon: <Clock className="w-12 h-12" />,
      title: 'Real-time Updates',
      description: 'Live queue status and waiting time estimates'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-cyan-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <Activity className="w-8 h-8 text-teal-600" />
              <span className="text-2xl font-bold text-teal-600">MediQ</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link to={ROUTES.LOGIN}>
                <Button variant="outline">Sign In</Button>
              </Link>
              <Link to={ROUTES.CLINIC_SIGNUP}>
                <Button variant="primary">Register Clinic</Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center mb-16">
            <h1 className="text-5xl font-bold text-gray-900 mb-4">
              Healthcare Queue Management
              <span className="block text-teal-600 mt-2">Made Simple</span>
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Streamline your clinic's patient flow with our intelligent queue
              management system. Reduce wait times and improve patient satisfaction.
            </p>
            <div className="mt-8 flex justify-center space-x-4">
              <Link to={ROUTES.CLINIC_SIGNUP}>
                <Button variant="primary" size="lg">
                  Register Your Clinic
                </Button>
              </Link>
              <Link to={ROUTES.LOGIN}>
                <Button variant="outline" size="lg">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-20">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-white p-8 rounded-xl shadow-lg hover:shadow-xl transition-shadow"
              >
                <div className="text-teal-600 mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-gray-200 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <p className="text-center text-gray-600">
            © 2026 MediQ. Healthcare Queue Management System.
          </p>
        </div>
      </footer>
    </div>
  );
};