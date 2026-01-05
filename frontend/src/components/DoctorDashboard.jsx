import React, { useState, useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import QueueDisplay from './QueueDisplay';
import axios from '../utils/axios';

export default function DoctorDashboard() {
    const { user } = useUser();
    const [tokens, setTokens] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchQueue = async () => {
        try {
            const response = await axios.get('/api/doctor/queue/today');
            if (response.data.success) {
                setTokens(response.data.data.tokens || []);
            }
        } catch (error) {
            console.error('Failed to fetch queue:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQueue();
        // Refresh queue every 30 seconds
        const interval = setInterval(fetchQueue, 30000);
        return () => clearInterval(interval);
    }, []);

    const handleTokenCancelled = (tokenId) => {
        setTokens(tokens.filter(t => t._id !== tokenId));
        // Refresh to get recalculated times
        fetchQueue();
    };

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

                <div className="grid grid-cols-1 gap-6">
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <QueueDisplay 
                            tokens={tokens}
                            role="doctor"
                            userId={user?._id}
                            onTokenCancelled={handleTokenCancelled}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}