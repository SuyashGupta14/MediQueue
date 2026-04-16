import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { PasswordStrengthChecker, validatePasswordStrength } from '../../components/common/PasswordStrengthChecker';
import { Button } from '../../components/common/Button';
import axios from '../../utils/axios';

export const ChangePasswordPage = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const [formData, setFormData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [showPassword, setShowPassword] = useState({ current: false, new: false, confirm: false });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const getDashboardRoute = () => {
        const routes = {
            'DOCTOR': '/doctor/dashboard',
            'RECEPTIONIST': '/receptionist/dashboard',
            'CLINIC_OWNER': '/clinic-owner/dashboard',
            'ADMIN': '/admin/dashboard',
            'PATIENT': '/patient/dashboard'
        };
        return routes[user?.role] || '/';
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (formData.newPassword !== formData.confirmPassword) {
            setError('Passwords do not match');
            return;
        }
        const { isValid, errors } = validatePasswordStrength(formData.newPassword);
        if (!isValid) {
            setError(`Weak password: ${errors.join(', ')}`);
            return;
        }

        setLoading(true);
        try {
            await axios.post('/api/users/change-password', {
                currentPassword: formData.currentPassword,
                newPassword: formData.newPassword
            });

            navigate(getDashboardRoute());
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to change password');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-linear-to-br from-teal-50 to-blue-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
                <button
                    onClick={() => navigate(getDashboardRoute())}
                    className="flex items-center text-gray-500 hover:text-gray-700 mb-6 transition-colors cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4 mr-2 " />
                    Back to Dashboard
                </button>

                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Lock className="w-8 h-8 text-teal-600" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900">Change Your Password</h1>
                    <p className="text-gray-500 mt-2">Please set a new password for your account</p>
                </div>

                {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm mb-4">{error}</div>}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="relative">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Current/Temp Password</label>
                        <input
                            type={showPassword.current ? 'text' : 'password'}
                            name="currentPassword"
                            value={formData.currentPassword}
                            onChange={handleChange}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                            required
                        />
                        <button type="button" onClick={() => setShowPassword(p => ({ ...p, current: !p.current }))} className="absolute right-3 top-9 text-gray-400">
                            {showPassword.current ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                    </div>

                    <div className="relative">
                        <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                        <input
                            type={showPassword.new ? 'text' : 'password'}
                            name="newPassword"
                            value={formData.newPassword}
                            onChange={handleChange}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                            required
                        />
                        <button type="button" onClick={() => setShowPassword(p => ({ ...p, new: !p.new }))} className="absolute right-3 top-9 text-gray-400">
                            {showPassword.new ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                    </div>
                    <PasswordStrengthChecker password={formData.newPassword} />

                    <div className="relative">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                        <input
                            type={showPassword.confirm ? 'text' : 'password'}
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                            required
                        />
                        <button type="button" onClick={() => setShowPassword(p => ({ ...p, confirm: !p.confirm }))} className="absolute right-3 top-9 text-gray-400">
                            {showPassword.confirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                    </div>

                    <Button type="submit" variant="primary" disabled={loading} className="w-full mt-6">
                        {loading ? 'Changing...' : 'Change Password'}
                    </Button>
                </form>
            </div>
        </div>
    );
};