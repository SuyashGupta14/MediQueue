import React from 'react';
import { useUser } from '../contexts/UserContext';

export default function DoctorDashboard() {
    const { user } = useUser();

    return (
        <div className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Doctor Dashboard
                    </h1>
                    <p className="text-gray-600">
                        Welcome, {user?.username}! Role: {user?.role}
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            View Patients
                        </h2>
                        <p className="text-gray-600">
                            Access patient information and history.
                        </p>
                        {/* Placeholder for future functionality */}
                        <div className="mt-4 p-4 bg-gray-100 rounded">
                            Feature coming soon...
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            Medical Records
                        </h2>
                        <p className="text-gray-600">
                            Update and review medical records.
                        </p>
                        {/* Placeholder for future functionality */}
                        <div className="mt-4 p-4 bg-gray-100 rounded">
                            Feature coming soon...
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            Consultations
                        </h2>
                        <p className="text-gray-600">
                            Manage patient consultations and notes.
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