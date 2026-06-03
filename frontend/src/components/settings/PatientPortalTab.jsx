import React, { useState, useCallback } from 'react';
import { Globe, Image as ImageIcon, X, Upload, Calendar, Tag, Loader2, AlertCircle, Trash2, Plus } from 'lucide-react';
import axios from '../../utils/axios';

/**
 * Patient Portal Settings Tab
 * 
 * Allows clinic owners to configure their public-facing portal presence:
 * - Visibility toggle (isPubliclyListed)
 * - Description (max 500 chars)
 * - Treatments tag input
 * - Photo upload (up to 3 images via S3 presigned URLs)
 * - Online booking settings (toggle, max per slot, slots display)
 */
export const PatientPortalTab = ({ clinicData, onUpdate }) => {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // ── Local state for portal fields ────────────────────────────────
    const [isPubliclyListed, setIsPubliclyListed] = useState(clinicData?.isPubliclyListed ?? true);
    const [description, setDescription] = useState(clinicData?.description || '');
    const [treatments, setTreatments] = useState(clinicData?.treatments || []);
    const [treatmentInput, setTreatmentInput] = useState('');
    const [images, setImages] = useState(clinicData?.images || []);
    const [acceptOnlineBookings, setAcceptOnlineBookings] = useState(
        clinicData?.bookingSettings?.acceptOnlineBookings ?? false
    );
    const [maxBookingsPerSlot, setMaxBookingsPerSlot] = useState(
        clinicData?.bookingSettings?.maxBookingsPerSlot ?? 20
    );
    const [slots, setSlots] = useState(clinicData?.bookingSettings?.slots || []);

    // ── Image upload state ───────────────────────────────────────────
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [deleting, setDeleting] = useState(null); // key of image being deleted

    // ── Treatments: add / remove ─────────────────────────────────────
    const addTreatment = () => {
        const tag = treatmentInput.trim().toLowerCase();
        if (!tag) return;
        if (treatments.includes(tag)) {
            setTreatmentInput('');
            return;
        }
        setTreatments(prev => [...prev, tag]);
        setTreatmentInput('');
    };

    const removeTreatment = (tag) => {
        setTreatments(prev => prev.filter(t => t !== tag));
    };

    const handleTreatmentKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addTreatment();
        }
    };

    // ── Slot management ──────────────────────────────────────────────
    const addSlot = () => {
        if (slots.length >= 2) return; // Max 2 slots (Morning/Evening)
        const usedLabels = slots.map(s => s.label);
        const nextLabel = !usedLabels.includes('Morning') ? 'Morning' : 'Evening';
        const defaultTimes = nextLabel === 'Morning'
            ? { start: '09:00', end: '13:00' }
            : { start: '14:00', end: '18:00' };
        setSlots(prev => [...prev, { label: nextLabel, ...defaultTimes }]);
    };

    const removeSlot = (index) => {
        setSlots(prev => prev.filter((_, i) => i !== index));
    };

    const updateSlot = (index, field, value) => {
        setSlots(prev => prev.map((slot, i) =>
            i === index ? { ...slot, [field]: value } : slot
        ));
    };

    // ── Image Upload (S3 Presigned URL flow) ─────────────────────────
    const handleImageUpload = useCallback(async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            setError('Only JPEG, PNG, and WebP images are allowed');
            return;
        }

        // Validate file size (5MB)
        if (file.size > 5 * 1024 * 1024) {
            setError('Image must be smaller than 5MB');
            return;
        }

        if (images.length >= 3) {
            setError('Maximum 3 images allowed. Delete one first.');
            return;
        }

        setError('');
        setUploading(true);
        setUploadProgress(0);

        try {
            // Step 1: Get presigned URL from backend
            setUploadProgress(10);
            const { data: presignedData } = await axios.post('/api/uploads/presigned-url', {
                fileType: file.type
            });

            if (!presignedData.success) {
                throw new Error(presignedData.message || 'Failed to get upload URL');
            }

            const { uploadUrl, key, publicUrl } = presignedData.data;

            // Step 2: Upload directly to S3 using the presigned URL
            setUploadProgress(30);
            const s3Response = await fetch(uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': file.type },
                body: file
            });

            // fetch() does NOT throw on HTTP errors — must check .ok manually
            if (!s3Response.ok) {
                const errorText = await s3Response.text().catch(() => '');
                console.error('S3 upload failed:', s3Response.status, errorText);
                throw new Error(
                    s3Response.status === 403
                        ? 'Upload URL expired or S3 access denied. Please try again.'
                        : `S3 upload failed (HTTP ${s3Response.status}). Check S3 bucket CORS configuration.`
                );
            }

            setUploadProgress(70);

            // Step 3: Confirm upload with backend (saves to clinic.images[])
            const { data: confirmData } = await axios.post('/api/uploads/confirm', {
                key,
                url: publicUrl
            });

            if (!confirmData.success) {
                throw new Error(confirmData.message || 'Failed to confirm upload');
            }

            setUploadProgress(100);
            setImages(confirmData.data.images);
            setSuccess('Image uploaded successfully!');
            setTimeout(() => setSuccess(''), 3000);

        } catch (err) {
            console.error('Image upload failed:', err);
            setError(err.response?.data?.message || err.message || 'Failed to upload image');
        } finally {
            setUploading(false);
            setUploadProgress(0);
            // Reset the file input so the same file can be re-selected
            e.target.value = '';
        }
    }, [images]);

    // ── Image Delete ─────────────────────────────────────────────────
    const handleDeleteImage = async (key) => {
        setDeleting(key);
        setError('');

        try {
            const { data } = await axios.delete(`/api/uploads/${key}`);
            if (data.success) {
                setImages(data.data.images);
                setSuccess('Image deleted');
                setTimeout(() => setSuccess(''), 3000);
            }
        } catch (err) {
            console.error('Image delete failed:', err);
            setError(err.response?.data?.message || 'Failed to delete image');
        } finally {
            setDeleting(null);
        }
    };

    // ── Save Portal Settings ─────────────────────────────────────────
    const handleSave = async () => {
        setSaving(true);
        setError('');
        setSuccess('');

        try {
            const payload = {
                description: description || null,
                treatments,
                isPubliclyListed,
                bookingSettings: {
                    acceptOnlineBookings,
                    maxBookingsPerSlot: Number(maxBookingsPerSlot),
                    slots
                }
            };

            const { data } = await axios.put('/api/subscription/my-clinic', payload);

            if (data.success) {
                setSuccess('Patient Portal settings saved successfully!');
                setTimeout(() => setSuccess(''), 3000);
                if (onUpdate) onUpdate(data.clinic);
            }
        } catch (err) {
            console.error('Save portal settings failed:', err);
            setError(err.response?.data?.message || 'Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-3xl space-y-6 pb-20">
            {/* Alerts */}
            {error && (
                <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-lg border border-red-200">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <p>{error}</p>
                    <button onClick={() => setError('')} className="ml-auto">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-center gap-2 p-4 bg-green-50 text-green-700 rounded-lg border border-green-200">
                    <span>✓</span>
                    <p>{success}</p>
                </div>
            )}

            {/* ── Section: Visibility ──────────────────────────────────── */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                    <Globe className="w-5 h-5 text-gray-400" />
                    Visibility
                </h3>

                <div className="flex items-center justify-between">
                    <div>
                        <p className="font-medium text-gray-900">List clinic on Patient Portal</p>
                        <p className="text-sm text-gray-500">
                            When enabled, patients can find your clinic via search
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsPubliclyListed(!isPubliclyListed)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${
                            isPubliclyListed ? 'bg-teal-600' : 'bg-gray-200'
                        }`}
                    >
                        <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                isPubliclyListed ? 'translate-x-5' : 'translate-x-0'
                            }`}
                        />
                    </button>
                </div>
            </div>

            {/* ── Section: Profile ─────────────────────────────────────── */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                    <Tag className="w-5 h-5 text-gray-400" />
                    Clinic Profile
                </h3>

                <div className="space-y-4">
                    {/* Description */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => {
                                if (e.target.value.length <= 500) {
                                    setDescription(e.target.value);
                                }
                            }}
                            rows={3}
                            placeholder="Tell patients about your clinic, services, and specialities..."
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none resize-none"
                        />
                        <p className={`text-xs mt-1 ${description.length >= 450 ? 'text-orange-500' : 'text-gray-400'}`}>
                            {description.length}/500 characters
                        </p>
                    </div>

                    {/* Treatments */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Treatments Offered
                        </label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={treatmentInput}
                                onChange={(e) => setTreatmentInput(e.target.value)}
                                onKeyDown={handleTreatmentKeyDown}
                                placeholder="Type a treatment and press Enter"
                                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                            />
                            <button
                                type="button"
                                onClick={addTreatment}
                                className="px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
                            >
                                Add
                            </button>
                        </div>

                        {treatments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-3">
                                {treatments.map(tag => (
                                    <span
                                        key={tag}
                                        className="inline-flex items-center gap-1 px-3 py-1 bg-teal-50 text-teal-700 rounded-full text-sm border border-teal-200"
                                    >
                                        {tag}
                                        <button
                                            type="button"
                                            onClick={() => removeTreatment(tag)}
                                            className="hover:text-red-500 transition-colors"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Section: Photos ──────────────────────────────────────── */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-gray-400" />
                    Clinic Photos
                    <span className="text-sm text-gray-400 font-normal">({images.length}/3)</span>
                </h3>

                {/* Image Grid */}
                <div className="grid grid-cols-3 gap-4 mb-4">
                    {images.map((img) => (
                        <div key={img.key} className="relative group aspect-video rounded-lg overflow-hidden border border-gray-200">
                            <img
                                src={img.url}
                                alt="Clinic"
                                className="w-full h-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => handleDeleteImage(img.key)}
                                disabled={deleting === img.key}
                                className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                            >
                                {deleting === img.key ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Trash2 className="w-4 h-4" />
                                )}
                            </button>
                        </div>
                    ))}

                    {/* Upload placeholder */}
                    {images.length < 3 && (
                        <label className="aspect-video rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-teal-400 hover:bg-teal-50/50 transition-all">
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleImageUpload}
                                disabled={uploading}
                                className="hidden"
                            />
                            {uploading ? (
                                <>
                                    <Loader2 className="w-8 h-8 text-teal-500 animate-spin mb-1" />
                                    <span className="text-xs text-teal-600">{uploadProgress}%</span>
                                </>
                            ) : (
                                <>
                                    <Upload className="w-8 h-8 text-gray-400 mb-1" />
                                    <span className="text-xs text-gray-500">Upload</span>
                                </>
                            )}
                        </label>
                    )}
                </div>
                <p className="text-xs text-gray-400">JPEG, PNG, or WebP. Max 5MB each.</p>
            </div>

            {/* ── Section: Online Bookings ─────────────────────────────── */}
            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-gray-400" />
                    Online Bookings
                </h3>

                <div className="space-y-4">
                    {/* Toggle */}
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="font-medium text-gray-900">Accept online booking requests</p>
                            <p className="text-sm text-gray-500">
                                Patients can request appointments from the portal
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setAcceptOnlineBookings(!acceptOnlineBookings)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${
                                acceptOnlineBookings ? 'bg-teal-600' : 'bg-gray-200'
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                    acceptOnlineBookings ? 'translate-x-5' : 'translate-x-0'
                                }`}
                            />
                        </button>
                    </div>

                    {/* Booking details — only show when enabled */}
                    {acceptOnlineBookings && (
                        <div className="space-y-4 pt-2 border-t border-gray-100">
                            {/* Max bookings per slot */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Max bookings per slot
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    max="100"
                                    value={maxBookingsPerSlot}
                                    onChange={(e) => setMaxBookingsPerSlot(e.target.value)}
                                    className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Maximum online booking requests per Morning/Evening slot
                                </p>
                            </div>

                            {/* Booking Slots */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="block text-sm font-medium text-gray-700">
                                        Booking Slots
                                    </label>
                                    {slots.length < 2 && (
                                        <button
                                            type="button"
                                            onClick={addSlot}
                                            className="inline-flex items-center gap-1 text-sm text-teal-600 hover:text-teal-700"
                                        >
                                            <Plus className="w-4 h-4" />
                                            Add Slot
                                        </button>
                                    )}
                                </div>

                                {slots.length === 0 ? (
                                    <p className="text-sm text-gray-400 italic">
                                        No slots configured. Add a Morning or Evening slot.
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {slots.map((slot, index) => (
                                            <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                                                <span className={`px-2 py-1 rounded text-xs font-medium ${
                                                    slot.label === 'Morning'
                                                        ? 'bg-amber-100 text-amber-700'
                                                        : 'bg-indigo-100 text-indigo-700'
                                                }`}>
                                                    {slot.label}
                                                </span>
                                                <input
                                                    type="time"
                                                    value={slot.start}
                                                    onChange={(e) => updateSlot(index, 'start', e.target.value)}
                                                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                                                />
                                                <span className="text-gray-400">→</span>
                                                <input
                                                    type="time"
                                                    value={slot.end}
                                                    onChange={(e) => updateSlot(index, 'end', e.target.value)}
                                                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 outline-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeSlot(index)}
                                                    className="ml-auto text-gray-400 hover:text-red-500 transition-colors"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Save Button ──────────────────────────────────────────── */}
            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 bg-teal-600 text-white font-medium rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors shadow-sm"
                >
                    {saving ? (
                        <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Saving...
                        </>
                    ) : (
                        'Save Portal Settings'
                    )}
                </button>
            </div>
        </div>
    );
};
