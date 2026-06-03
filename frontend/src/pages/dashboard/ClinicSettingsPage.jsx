import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Navbar } from '../../components/layout/Navbar';
import { OwnerTabNav } from '../../components/layout/OwnerTabNav';
import { Settings, Save, AlertCircle, CheckCircle2, Clock, MapPin, Phone, Globe } from 'lucide-react';
import axios from '../../utils/axios';
import { PatientPortalTab } from '../../components/settings/PatientPortalTab';

export const ClinicSettingsPage = () => {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [activeTab, setActiveTab] = useState('general');

    // Full clinic object from API (needed for PatientPortalTab)
    const [clinicData, setClinicData] = useState(null);

    const [formData, setFormData] = useState({
        name: '',
        contact: { phone: '', email: '', website: '' },
        address: { street: '', city: '', state: '', pincode: '' },
        settings: { 
            defaultConsultationMinutes: 10,
            workingHours: { start: '09:00', end: '18:00' }
        }
    });

    useEffect(() => {
        const fetchClinicInfo = async () => {
            try {
                const { data } = await axios.get('/api/subscription/my-clinic');
                if (data.success && data.clinic) {
                    setClinicData(data.clinic);
                    setFormData({
                        name: data.clinic.name || '',
                        contact: { 
                            phone: data.clinic.contact?.phone || '', 
                            email: data.clinic.contact?.email || '', 
                            website: data.clinic.contact?.website || '' 
                        },
                        address: { 
                            street: data.clinic.address?.street || '', 
                            city: data.clinic.address?.city || '', 
                            state: data.clinic.address?.state || '', 
                            pincode: data.clinic.address?.pincode || '' 
                        },
                        settings: {
                            defaultConsultationMinutes: data.clinic.settings?.defaultConsultationMinutes || 10,
                            workingHours: {
                                start: data.clinic.settings?.workingHours?.start || '09:00',
                                end: data.clinic.settings?.workingHours?.end || '18:00'
                            }
                        }
                    });
                }
            } catch (err) {
                console.error('Failed to load clinic info:', err);
                setError('Failed to load clinic information');
            } finally {
                setLoading(false);
            }
        };

        fetchClinicInfo();
    }, []);

    const handleChange = (section, field, value) => {
        if (section) {
            setFormData(prev => ({
                ...prev,
                [section]: {
                    ...prev[section],
                    [field]: value
                }
            }));
        } else {
            setFormData(prev => ({ ...prev, [field]: value }));
        }
    };

    const handleWorkingHoursChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            settings: {
                ...prev.settings,
                workingHours: {
                    ...prev.settings.workingHours,
                    [field]: value
                }
            }
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setSuccess('');

        try {
            const { data } = await axios.put('/api/subscription/my-clinic', formData);
            if (data.success) {
                setSuccess('Clinic settings updated successfully!');
                setTimeout(() => setSuccess(''), 3000);
            }
        } catch (err) {
            console.error('Failed to update clinic info:', err);
            setError(err.response?.data?.message || 'Failed to update settings');
        } finally {
            setSaving(false);
        }
    };

    const tabs = [
        { id: 'general', label: 'General', icon: Settings },
        { id: 'portal', label: 'Patient Portal', icon: Globe },
    ];

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar user={user} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Page header */}
                <div className="mb-2">
                    <h1 className="text-3xl font-bold text-gray-900">Clinic Dashboard</h1>
                    <p className="text-gray-600 mt-1">Welcome, {user?.username}</p>
                </div>

                <OwnerTabNav />

                {/* Section title */}
                <div className="flex items-center gap-3 mb-6">
                    <div className="bg-teal-100 p-2 rounded-lg">
                        <Settings className="w-6 h-6 text-teal-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-semibold text-gray-900">Clinic Settings</h2>
                        <p className="text-sm text-gray-500">Manage your clinic profile, contact info, and patient portal.</p>
                    </div>
                </div>

                {/* Sub-tabs: General | Patient Portal */}
                <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
                    {tabs.map(tab => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                                    activeTab === tab.id
                                        ? 'bg-white text-teal-700 shadow-sm'
                                        : 'text-gray-500 hover:text-gray-700'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* ── General Settings Tab Alerts ──────────────────── */}
                {activeTab === 'general' && (
                    <>
                        {error && (
                            <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-lg mb-6 border border-red-200">
                                <AlertCircle className="w-5 h-5 shrink-0" />
                                <p>{error}</p>
                            </div>
                        )}

                        {success && (
                            <div className="flex items-center gap-2 p-4 bg-green-50 text-green-700 rounded-lg mb-6 border border-green-200">
                                <CheckCircle2 className="w-5 h-5 shrink-0" />
                                <p>{success}</p>
                            </div>
                        )}
                    </>
                )}

                {loading ? (
                    <div className="animate-pulse space-y-6">
                        <div className="h-64 bg-gray-200 rounded-xl w-full max-w-3xl"></div>
                        <div className="h-40 bg-gray-200 rounded-xl w-full max-w-3xl"></div>
                    </div>
                ) : (
                    <>
                        {/* ── General Tab ──────────────────────────────── */}
                        {activeTab === 'general' && (
                            <form onSubmit={handleSubmit} className="max-w-3xl space-y-6 pb-20">
                                
                                {/* Basic Info */}
                                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                                        <MapPin className="w-5 h-5 text-gray-400" />
                                        Basic Details
                                    </h3>
                                    
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Clinic Name</label>
                                            <input 
                                                type="text" 
                                                required
                                                value={formData.name}
                                                onChange={(e) => handleChange(null, 'name', e.target.value)}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none"
                                                placeholder="e.g. City Health Clinic"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
                                                <input 
                                                    type="text" 
                                                    value={formData.address.street}
                                                    onChange={(e) => handleChange('address', 'street', e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                                                <input 
                                                    type="text" 
                                                    required
                                                    value={formData.address.city}
                                                    onChange={(e) => handleChange('address', 'city', e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
                                                <input 
                                                    type="text" 
                                                    required
                                                    value={formData.address.state}
                                                    onChange={(e) => handleChange('address', 'state', e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Pincode</label>
                                                <input 
                                                    type="text" 
                                                    value={formData.address.pincode}
                                                    onChange={(e) => handleChange('address', 'pincode', e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Contact Info */}
                                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                                        <Phone className="w-5 h-5 text-gray-400" />
                                        Contact Information
                                    </h3>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                                            <input 
                                                type="tel" 
                                                required
                                                value={formData.contact.phone}
                                                onChange={(e) => handleChange('contact', 'phone', e.target.value)}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                                            <input 
                                                type="email" 
                                                readOnly
                                                value={formData.contact.email}
                                                className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-gray-100 text-gray-500 cursor-not-allowed outline-none"
                                            />
                                            <p className="text-xs text-gray-400 mt-1">Registration email cannot be changed</p>
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Website (Optional)</label>
                                            <input 
                                                type="url" 
                                                value={formData.contact.website}
                                                onChange={(e) => handleChange('contact', 'website', e.target.value)}
                                                placeholder="https://"
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Operations Info */}
                                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                                    <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                                        <Clock className="w-5 h-5 text-gray-400" />
                                        Operations
                                    </h3>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Opening Time</label>
                                            <input 
                                                type="time" 
                                                value={formData.settings.workingHours.start}
                                                onChange={(e) => handleWorkingHoursChange('start', e.target.value)}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Closing Time</label>
                                            <input 
                                                type="time" 
                                                value={formData.settings.workingHours.end}
                                                onChange={(e) => handleWorkingHoursChange('end', e.target.value)}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Default Consultation Time (mins)</label>
                                            <input 
                                                type="number" 
                                                min="1"
                                                value={formData.settings.defaultConsultationMinutes}
                                                onChange={(e) => handleChange('settings', 'defaultConsultationMinutes', Number(e.target.value))}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                            />
                                            <p className="text-xs text-gray-500 mt-1">Used to estimate patient waiting times</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Submit Button */}
                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="flex items-center gap-2 px-6 py-2.5 bg-teal-600 text-white font-medium rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors shadow-sm"
                                    >
                                        {saving ? (
                                            <>
                                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="w-5 h-5" />
                                                Save Changes
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* ── Patient Portal Tab ──────────────────────── */}
                        {activeTab === 'portal' && clinicData && (
                            <PatientPortalTab
                                clinicData={clinicData}
                                onUpdate={(updatedClinic) => setClinicData(updatedClinic)}
                            />
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
