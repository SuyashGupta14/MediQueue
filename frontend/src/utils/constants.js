// src/utils/constants.js

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const ROLES = {
  PATIENT: 'PATIENT',
  DOCTOR: 'DOCTOR',
  RECEPTIONIST: 'RECEPTIONIST',
  CLINIC_OWNER: 'CLINIC_OWNER',
  ADMIN: 'ADMIN'
};

export const TOKEN_STATUS = {
  WAITING: 'WAITING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED'
};

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  CLINIC_SIGNUP: '/signup/clinic',
  PROFILE: '/profile',
  PRICING: '/pricing',
  CLINIC_OWNER_DASHBOARD: '/clinic-owner/dashboard',
  CLINIC_OWNER_ANALYTICS: '/clinic-owner/analytics',
  CLINIC_OWNER_TRANSACTIONS: '/clinic-owner/transactions',
  CLINIC_OWNER_SETTINGS: '/clinic-owner/settings',
  CLINIC_OWNER_RECORDS: '/clinic-owner/records',
  DOCTOR_DASHBOARD: '/doctor/dashboard',
  PATIENT_DASHBOARD: '/patient/dashboard',
  RECEPTIONIST_DASHBOARD: '/receptionist/dashboard',
  ADMIN_DASHBOARD: '/admin/dashboard',
  CHANGE_PASSWORD: '/change-password'
};

export const STATUS_COLORS = {
  WAITING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-300',
  COMPLETED: 'bg-green-100 text-green-800 border-green-300',
  CANCELLED: 'bg-red-100 text-red-800 border-red-300'
};

export const THEME = {
  primary: 'bg-teal-600 hover:bg-teal-700 text-white',
  secondary: 'bg-blue-500 hover:bg-blue-600 text-white',
  success: 'bg-green-600 hover:bg-green-700 text-white',
  danger: 'bg-red-600 hover:bg-red-700 text-white',
  warning: 'bg-yellow-500 hover:bg-yellow-600 text-white',
  light: 'bg-gray-100 hover:bg-gray-200 text-gray-800'
};