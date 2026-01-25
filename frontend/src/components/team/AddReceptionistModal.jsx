import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { UserPlus, Mail, Phone, Copy, Check } from 'lucide-react';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';

export const AddReceptionistModal = ({ isOpen, onClose, onSuccess }) => {
    const [formData, setFormData] = useState({ name: '', email: '', phone: '', assignedDoctorIds: [] });
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => { if (isOpen) fetchDoctors(); }, [isOpen]);

    const fetchDoctors = async () => {
        try {
            const response = await axios.get('/api/team/members');
            if (response.data.success) setDoctors(response.data.data.doctors);
        } catch (err) { console.error('Error fetching doctors:', err); }
    };

    const handleChange = (e) => { setFormData({ ...formData, [e.target.name]: e.target.value }); setError(''); };

    const handleDoctorSelect = (doctorId) => {
        setFormData(prev => ({
            ...prev,
            assignedDoctorIds: prev.assignedDoctorIds.includes(doctorId)
                ? prev.assignedDoctorIds.filter(id => id !== doctorId)
                : [...prev.assignedDoctorIds, doctorId]
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const response = await axios.post('/api/team/add-receptionist', formData);
            if (response.data.success) { setSuccess(response.data.data); toast.success('Receptionist added successfully! 🎉'); onSuccess && onSuccess(); }
        } catch (err) { setError(err.response?.data?.message || 'Failed to add receptionist'); }
        finally { setLoading(false); }
    };

    const handleCopy = () => { navigator.clipboard.writeText(success.tempPassword); setCopied(true); setTimeout(() => setCopied(false), 2000); };
    const handleClose = () => { setFormData({ name: '', email: '', phone: '', assignedDoctorIds: [] }); setSuccess(null); setError(''); onClose(); };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Add Receptionist" size="md">
            {success ? (
                <div className="text-center py-4">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4"><Check className="w-8 h-8 text-green-600" /></div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Receptionist Added!</h3>
                    <p className="text-gray-600 mb-4">Credentials sent to <strong>{success.receptionist.email}</strong></p>
                    <div className="bg-gray-50 rounded-lg p-4 mb-4">
                        <p className="text-sm text-gray-500 mb-2">Temporary Password</p>
                        <div className="flex items-center justify-center gap-2">
                            <code className="text-lg font-mono bg-white px-4 py-2 rounded border">{success.tempPassword}</code>
                            <button onClick={handleCopy} className="p-2 hover:bg-gray-200 rounded">{copied ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5 text-gray-500" />}</button>
                        </div>
                    </div>
                    <Button onClick={handleClose} variant="primary" className="w-full">Done</Button>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm">{error}</div>}
                    <Input label="Name" name="name" value={formData.name} onChange={handleChange} placeholder="Jane Smith" required icon={<UserPlus className="w-5 h-5" />} />
                    <Input label="Email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="receptionist@example.com" required icon={<Mail className="w-5 h-5" />} />
                    <Input label="Phone" name="phone" value={formData.phone} onChange={handleChange} placeholder="9876543210" icon={<Phone className="w-5 h-5" />} />
                    {doctors.length > 0 && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Assign to Doctors</label>
                            <div className="space-y-2 max-h-32 overflow-y-auto border rounded-lg p-2">
                                {doctors.map(doctor => (
                                    <label key={doctor._id} className="flex items-center p-2 hover:bg-gray-50 rounded cursor-pointer">
                                        <input type="checkbox" checked={formData.assignedDoctorIds.includes(doctor._id)} onChange={() => handleDoctorSelect(doctor._id)} className="h-4 w-4 text-teal-600 rounded border-gray-300" />
                                        <span className="ml-2 text-sm text-gray-700">{doctor.username}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}
                    <div className="flex gap-3 pt-4">
                        <Button type="button" variant="outline" onClick={handleClose} className="flex-1">Cancel</Button>
                        <Button type="submit" variant="primary" disabled={loading} className="flex-1">{loading ? 'Adding...' : 'Add Receptionist'}</Button>
                    </div>
                </form>
            )}
        </Modal>
    );
};