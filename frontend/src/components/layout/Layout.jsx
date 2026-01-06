import React from 'react';
import { Navbar } from './Navbar';

// src/components/layout/Layout.jsx

export const Layout = ({ children, user }) => {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <p className="text-center text-sm text-gray-600">
            © 2025 MediQueue. Healthcare Queue Management System.
          </p>
        </div>
      </footer>
    </div>
  );
};