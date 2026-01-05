import React, { useState, useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import QueueDisplay from './QueueDisplay';
import axios from '../utils/axios';

export default function PatientDashboard() {
    const { user } = useUser();
    const [tokens, setTokens] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchMyToken = async () => {
        try {
            const response = await axios.get('/api/patient/my-token');
            if (response.data.success && response.data.data.token) {
                setTokens([response.data.data.token]);
            }
        } catch (error) {
            console.error('Failed to fetch token:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMyToken();
        // Refresh every 20 seconds
        const interval = setInterval(fetchMyToken, 20000);
        return () => clearInterval(interval);
    }, []);

    const handleTokenCancelled = (tokenId) => {
        setTokens([]);
        fetchMyToken();
    };

    return (
        <div className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Patient Dashboard
                    </h1>
                    <p className="text-gray-600">
                        Welcome, {user?.username}! Role: {user?.role}
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-6">
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <QueueDisplay 
                            tokens={tokens}
                            role="patient"
                            userId={user?._id}
                            onTokenCancelled={handleTokenCancelled}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}