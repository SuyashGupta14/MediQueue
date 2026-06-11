import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, Pencil, Check, X, Loader2, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import patientAxios from '../utils/axios';
import { usePatientAuth } from '../contexts/PatientAuthContext';
import toast from 'react-hot-toast';

export const ProfilePage = () => {
  const { patient, setPatient } = usePatientAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '' });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data } = await patientAxios.get('/api/patient-auth/me');
        if (data.success) {
          setProfile(data.user);
          setForm({ name: data.user.name || '', phone: data.user.phone || '' });
        }
      } catch {
        toast.error('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleSave = async () => {
    if (!form.name.trim()) return toast.error('Name is required');
    setSaving(true);
    try {
      const { data } = await patientAxios.put('/api/patient-auth/profile', {
        name: form.name.trim(),
        phone: form.phone.trim(),
      });
      if (data.success) {
        setProfile(data.user);
        setEditing(false);
        toast.success('Profile updated!');
        setPatient(data.user);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm({ name: profile?.name || '', phone: profile?.phone || '' });
    setEditing(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      {/* Back link */}
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-teal-600 mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </Link>

      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 bg-teal-100 rounded-2xl flex items-center justify-center">
          <User className="w-8 h-8 text-teal-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{profile?.name || 'Patient'}</h1>
          <p className="text-sm text-gray-500">Manage your profile information</p>
        </div>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Name */}
        <div className="p-5 border-b border-gray-100">
          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">Full Name</label>
          {editing ? (
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                placeholder="Your full name"
              />
            </div>
          ) : (
            <p className="text-gray-900 font-medium">{profile?.name || '—'}</p>
          )}
        </div>

        {/* Email (read-only) */}
        <div className="p-5 border-b border-gray-100">
          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">Email</label>
          <div className="flex items-center gap-2 text-gray-900">
            <Mail className="w-4 h-4 text-gray-400" />
            <span>{profile?.email || '—'}</span>
          </div>
          {editing && <p className="text-xs text-gray-400 mt-1.5">Email cannot be changed</p>}
        </div>

        {/* Phone */}
        <div className="p-5">
          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2 block">Phone</label>
          {editing ? (
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="tel"
                value={form.phone}
                onChange={e => setForm({ ...form, phone: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                placeholder="+91 9876543210"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 text-gray-900">
              <Phone className="w-4 h-4 text-gray-400" />
              <span>{profile?.phone || 'Not set'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex gap-3">
        {editing ? (
          <>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-teal-600 text-white text-sm font-medium rounded-xl hover:bg-teal-700 transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Save Changes
            </button>
            <button
              onClick={handleCancel}
              disabled={saving}
              className="px-5 py-2.5 border border-gray-300 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-teal-600 text-white text-sm font-medium rounded-xl hover:bg-teal-700 transition-colors"
          >
            <Pencil className="w-4 h-4" />
            Edit Profile
          </button>
        )}
      </div>
    </div>
  );
};
