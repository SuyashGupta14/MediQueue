import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Activity, Search, CalendarCheck, LogOut, Menu, X, User, Home } from 'lucide-react';
import { usePatientAuth } from '../contexts/PatientAuthContext';
import toast from 'react-hot-toast';

export const Navbar = () => {
  const { patient, logout } = usePatientAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/login');
  };

  const navLink = (to, label, Icon) => {
    const active = location.pathname === to;
    return (
      <Link
        to={to}
        onClick={() => setMobileOpen(false)}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
          active
            ? 'bg-teal-50 text-teal-700'
            : 'text-gray-600 hover:text-teal-700 hover:bg-teal-50'
        }`}
      >
        <Icon className="w-4 h-4" />
        {label}
      </Link>
    );
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">
            Medi<span className="text-teal-600">Queue</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {!patient && navLink('/', 'Home', Home)}
          {navLink('/clinics', 'Find Clinics', Search)}
          {patient && navLink('/appointments', 'My Appointments', CalendarCheck)}
          {patient && navLink('/dashboard', 'Dashboard', Activity)}
        </nav>

        {/* Right side */}
        <div className="hidden md:flex items-center gap-3">
          {patient ? (
            <div className="flex items-center gap-3">
              <Link to="/profile" className="flex items-center gap-2 text-sm text-gray-700 hover:text-teal-700 transition-colors">
                <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center">
                  <User className="w-4 h-4 text-teal-600" />
                </div>
                <span className="font-medium">{patient.username || patient.name}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-teal-700 transition-colors"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="px-4 py-2 text-sm font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-3 space-y-1">
          {!patient && navLink('/', 'Home', Home)}
          {navLink('/clinics', 'Find Clinics', Search)}
          {patient && navLink('/appointments', 'My Appointments', CalendarCheck)}
          {patient && navLink('/dashboard', 'Dashboard', Activity)}
          {patient && navLink('/profile', 'My Profile', User)}
          {patient ? (
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          ) : (
            <div className="flex flex-col gap-1 pt-2 border-t border-gray-100">
              <Link to="/login" onClick={() => setMobileOpen(false)} className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg">Login</Link>
              <Link to="/signup" onClick={() => setMobileOpen(false)} className="px-3 py-2 text-sm bg-teal-600 text-white rounded-lg text-center">Sign Up</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
