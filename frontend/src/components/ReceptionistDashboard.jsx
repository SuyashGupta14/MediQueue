import React, { useState, useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import QueueDisplay from './QueueDisplay';
import axios from '../utils/axios';

export default function ReceptionistDashboard() {
    const { user } = useUser();
    const [tokens, setTokens] = useState([]);
    const [loading, setLoading] = useState(true);
    const [doctorId, setDoctorId] = useState('');
    const [doctors, setDoctors] = useState([]);

    useEffect(() => {
        // Fetch list of doctors for queue selection
        const fetchDoctors = async () => {
            try {
                const response = await axios.get('/api/users?role=DOCTOR');
                if (response.data.success) {
                    setDoctors(response.data.data || []);
                    if (response.data.data?.length > 0) {
                        setDoctorId(response.data.data[0]._id);
                    }
                }
            } catch (error) {
                console.error('Failed to fetch doctors:', error);
            }
        };
        
        fetchDoctors();
    }, []);

    const fetchQueue = async () => {
        if (!doctorId) {
            setTokens([]);
            return;
        }

        try {
            const response = await axios.get('/api/receptionist/queue', {
                params: { doctorId }
            });
            if (response.data.success) {
                const allTokens = [
                    ...(response.data.data?.waiting || []),
                    ...(response.data.data?.inProgress || []),
                    ...(response.data.data?.completed || []),
                    ...(response.data.data?.cancelled || [])
                ];
                setTokens(allTokens);
            }
        } catch (error) {
            console.error('Failed to fetch queue:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQueue();
        // Refresh every 30 seconds
        const interval = setInterval(fetchQueue, 30000);
        return () => clearInterval(interval);
    }, [doctorId]);

    const handleTokenCancelled = (tokenId) => {
        setTokens(tokens.filter(t => t._id !== tokenId));
        fetchQueue();
    };

    return (
        <div className="min-h-screen bg-gray-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Receptionist Dashboard
                    </h1>
                    <p className="text-gray-600">
                        Welcome, {user?.username}! Role: {user?.role}
                    </p>
                </div>

                <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                        Select Doctor:
                    </label>
                    <select
                        value={doctorId}
                        onChange={(e) => setDoctorId(e.target.value)}
                        className="w-full max-w-md px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                    >
                        <option value="">-- Choose a doctor --</option>
                        {doctors.map((doctor) => (
                            <option key={doctor._id} value={doctor._id}>
                                {doctor.username}
                            </option>
                        ))}
                    </select>
                </div>

                {doctorId && (
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <QueueDisplay 
                            tokens={tokens}
                            role="receptionist"
                            userId={user?._id}
                            onTokenCancelled={handleTokenCancelled}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}