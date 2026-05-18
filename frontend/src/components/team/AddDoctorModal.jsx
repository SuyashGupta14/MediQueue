import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { UserPlus, Mail, Phone, Stethoscope, Copy, Check, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import { ROUTES } from '../../utils/constants';

export const AddDoctorModal = ({ isOpen, onClose, onSuccess }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        specialty: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(null);
    const [copied, setCopied] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const response = await axios.post('/api/team/invite-doctor', formData);
            if (response.data.success) {
                setSuccess(response.data.data);
                toast.success('Doctor invited successfully! 🎉');
                onSuccess && onSuccess();
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to invite doctor';
            const isSubError = err.response?.status === 403;
            setError({ text: msg, isSubError });
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(success.tempPassword);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleClose = () => {
        setFormData({ name: '', email: '', phone: '', specialty: '' });
        setSuccess(null);
        setError(null);
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Invite Doctor" size="md">
            {success ? (
                <div className="text-center py-4">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Check className="w-8 h-8 text-green-600" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Doctor Invited!</h3>
                    <p className="text-gray-600 mb-4">
                        An invitation email has been sent to <strong>{success.doctor.email}</strong>
                    </p>
                    <div className="bg-gray-50 rounded-lg p-4 mb-4">
                        <p className="text-sm text-gray-500 mb-2">Temporary Password</p>
                        <div className="flex items-center justify-center gap-2">
                            <code className="text-lg font-mono bg-white px-4 py-2 rounded border">
                                {success.tempPassword}
                            </code>
                            <button onClick={handleCopy} className="p-2 hover:bg-gray-200 rounded">
                                {copied ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5 text-gray-500" />}
                            </button>
                        </div>
                    </div>
                    <Button onClick={handleClose} variant="primary" className="w-full">Done</Button>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className={`p-3 rounded-lg text-sm ${error.isSubError ? 'bg-red-50 border border-red-200' : 'bg-red-50'}`}>
                            <div className="flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-red-700">{error.text}</p>
                                    {error.isSubError && (
                                        <Link
                                            to={ROUTES.PRICING}
                                            className="text-teal-600 font-medium hover:underline mt-1 inline-block"
                                            onClick={handleClose}
                                        >
                                            → Renew or upgrade your plan
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <Input label="Doctor Name" name="name" value={formData.name} onChange={handleChange} placeholder="Dr. John Doe" required icon={<UserPlus className="w-5 h-5" />} />
                    <Input label="Email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="doctor@example.com" required icon={<Mail className="w-5 h-5" />} />
                    <Input label="Phone" name="phone" value={formData.phone} onChange={handleChange} placeholder="9876543210" icon={<Phone className="w-5 h-5" />} />
                    <Input label="Specialty" name="specialty" value={formData.specialty} onChange={handleChange} placeholder="General Medicine" icon={<Stethoscope className="w-5 h-5" />} />

                    <div className="flex gap-3 pt-4">
                        <Button type="button" variant="outline" onClick={handleClose} className="flex-1">Cancel</Button>
                        <Button type="submit" variant="primary" disabled={loading} className="flex-1">{loading ? 'Inviting...' : 'Send Invite'}</Button>
                    </div>
                </form>
            )}
        </Modal>
    );
};