import React from 'react';
import { useUser } from '../contexts/UserContext';

export default function AdminDashboard() {
    const { user } = useUser();

    return (
        <div className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Admin Dashboard
                    </h1>
                    <p className="text-gray-600">
                        Welcome, {user?.username}! Role: {user?.role}
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            Manage Users
                        </h2>
                        <p className="text-gray-600">
                            Create, update, and manage user accounts and roles.
                        </p>
                        {/* Placeholder for future functionality */}
                        <div className="mt-4 p-4 bg-gray-100 rounded">
                            Feature coming soon...
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            System Settings
                        </h2>
                        <p className="text-gray-600">
                            Configure system-wide settings and preferences.
                        </p>
                        {/* Placeholder for future functionality */}
                        <div className="mt-4 p-4 bg-gray-100 rounded">
                            Feature coming soon...
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            Reports
                        </h2>
                        <p className="text-gray-600">
                            View system reports and analytics.
                        </p>
                        {/* Placeholder for future functionality */}
                        <div className="mt-4 p-4 bg-gray-100 rounded">
                            Feature coming soon...
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}