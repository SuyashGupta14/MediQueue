// src/pages/profile/ProfilePage.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Shield, ArrowLeft } from 'lucide-react';
import { authService } from '../../services/authService';
import { Layout } from '../../components/layout/Layout';
import { Card } from '../../components/common/Card';
import { Loading } from '../../components/common/Loading';
import { ROUTES, ROLES } from '../../utils/constants';

export const ProfilePage = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('user'));

  // Get dashboard route based on user role
  const getDashboardRoute = () => {
    const routes = {
      [ROLES.CLINIC_OWNER]: ROUTES.CLINIC_OWNER_DASHBOARD,
      [ROLES.DOCTOR]: ROUTES.DOCTOR_DASHBOARD,
      [ROLES.RECEPTIONIST]: ROUTES.RECEPTIONIST_DASHBOARD,
      [ROLES.ADMIN]: ROUTES.ADMIN_DASHBOARD,
      [ROLES.PATIENT]: ROUTES.PATIENT_DASHBOARD
    };
    return routes[user?.role] || ROUTES.HOME;
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await authService.getUserProfile();
        if (response.success) {
          setProfile(response.data);
        }
      } catch (err) {
        console.error('Failed to fetch profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  if (loading) {
    return (
      <Layout user={user}>
        <Loading text="Loading profile..." />
      </Layout>
    );
  }

  return (
    <Layout user={user}>
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => navigate(getDashboardRoute())}
          className="flex items-center text-gray-500 hover:text-gray-700 mb-6 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold text-gray-900 mb-6">My Profile</h1>

        <Card>
          <div className="space-y-6">
            <div className="flex items-center space-x-4">
              <div className="w-20 h-20 bg-teal-100 rounded-full flex items-center justify-center">
                <User className="w-10 h-10 text-teal-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  {profile?.username || user?.username}
                </h2>
                <p className="text-gray-600">{profile?.email || user?.email}</p>
              </div>
            </div>

            <div className="border-t pt-6 space-y-4">
              <div className="flex items-center space-x-3">
                <Mail className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Email</p>
                  <p className="text-base text-gray-900">
                    {profile?.email || user?.email}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <Shield className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Role</p>
                  <p className="text-base text-gray-900">
                    {profile?.role || user?.role}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <User className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Username</p>
                  <p className="text-base text-gray-900">
                    {profile?.username || user?.username}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </Layout>
  );
};