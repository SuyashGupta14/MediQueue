import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Navbar } from '../../components/layout/Navbar';
import { OwnerTabNav } from '../../components/layout/OwnerTabNav';
import { Settings, Save, AlertCircle, CheckCircle2, Clock, MapPin, Phone, Globe } from 'lucide-react';
import axios from '../../utils/axios';
import { PatientPortalTab } from '../../components/settings/PatientPortalTab';
import { GoogleMap, useJsApiLoader, MarkerF } from '@react-google-maps/api';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default Leaflet marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Leaflet click handler for setting clinic pin
const ClinicMapClickHandler = ({ onLocationSet }) => {
  useMapEvents({
    click(e) {
      onLocationSet(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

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
        latitude: 0,
        longitude: 0,
        settings: { 
            defaultConsultationMinutes: 10,
            workingHours: { start: '09:00', end: '18:00' }
        }
    });

    const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    const isApiKeyConfigured = googleMapsApiKey && googleMapsApiKey !== 'YOUR_GOOGLE_MAPS_API_KEY';

    const { isLoaded, loadError } = useJsApiLoader({
        googleMapsApiKey: isApiKeyConfigured ? googleMapsApiKey : '',
        libraries: ['places']
    });

    const defaultCenter = { lat: 28.6139, lng: 77.2090 };
    const [mapCenter, setMapCenter] = useState(defaultCenter);
    const [geocoding, setGeocoding] = useState(false);

    // Sync map center to coordinates on load
    useEffect(() => {
        if (formData.latitude && formData.longitude) {
            setMapCenter({ lat: formData.latitude, lng: formData.longitude });
        }
    }, [formData.latitude, formData.longitude]);

    const handleMarkerDragEnd = (e) => {
        const newLat = e.latLng.lat();
        const newLng = e.latLng.lng();
        setFormData(prev => ({
            ...prev,
            latitude: newLat,
            longitude: newLng
        }));
    };

    const handleLocateOnMap = () => {
        if (!window.google) return;
        const addressStr = `${formData.address.street || ''}, ${formData.address.city || ''}, ${formData.address.state || ''}, ${formData.address.pincode || ''}`;
        
        setGeocoding(true);
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ address: addressStr }, (results, status) => {
            setGeocoding(false);
            if (status === 'OK' && results[0]) {
                const loc = results[0].geometry.location;
                const newLat = loc.lat();
                const newLng = loc.lng();
                
                setFormData(prev => ({
                    ...prev,
                    latitude: newLat,
                    longitude: newLng
                }));
                setMapCenter({ lat: newLat, lng: newLng });
            } else {
                alert('Could not pinpoint address on map: ' + status);
            }
        });
    };

    const handleNominatimGeocode = async () => {
        const addressStr = `${formData.address.street || ''}, ${formData.address.city || ''}, ${formData.address.state || ''}, ${formData.address.pincode || ''}`;
        if (!addressStr.trim() || addressStr === ', , , ') {
            alert('Please enter an address first to fetch coordinates.');
            return;
        }

        setGeocoding(true);
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addressStr)}`);
            const data = await response.json();
            
            if (data && data.length > 0) {
                const newLat = parseFloat(data[0].lat);
                const newLng = parseFloat(data[0].lon);
                
                setFormData(prev => ({
                    ...prev,
                    latitude: newLat,
                    longitude: newLng
                }));
                setMapCenter({ lat: newLat, lng: newLng });
                alert('Coordinates fetched successfully from OpenStreetMap!');
            } else {
                alert('Could not find this address. Try being more specific (e.g. including City and State).');
            }
        } catch (err) {
            console.error('Nominatim error:', err);
            alert('Geocoding service unavailable. Please enter coordinates manually.');
        } finally {
            setGeocoding(false);
        }
    };

    const handleGPSDetect = () => {
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by your browser');
            return;
        }
        setGeocoding(true);
        navigator.geolocation.getCurrentPosition((position) => {
            setGeocoding(false);
            setFormData(prev => ({
                ...prev,
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            }));
            setMapCenter({ lat: position.coords.latitude, lng: position.coords.longitude });
        }, (error) => {
            setGeocoding(false);
            alert('Failed to get GPS location. Please ensure location permissions are granted.');
        });
    };

    const handleLeafletMapClick = (newLat, newLng) => {
        setFormData(prev => ({
            ...prev,
            latitude: newLat,
            longitude: newLng
        }));
        setMapCenter({ lat: newLat, lng: newLng });
    };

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
                        latitude: data.clinic.location?.coordinates?.[1] || 0,
                        longitude: data.clinic.location?.coordinates?.[0] || 0,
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

                                {/* Location Picker (Map Pin) */}
                                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6">
                                    <h3 className="text-lg font-medium text-gray-900 mb-2 flex items-center gap-2">
                                        <MapPin className="w-5 h-5 text-teal-600" />
                                        Clinic Location Entrance Pinpoint
                                    </h3>
                                    <p className="text-sm text-gray-500 mb-4">
                                        Ensure patients can find your clinic easily. Fill in your address details above, click "Pinpoint Address" to locate, and then drag the pin to your exact clinic entrance.
                                    </p>

                                    {!isApiKeyConfigured ? (
                                        <div className="space-y-4">
                                            <div className="flex flex-wrap gap-3 items-center">
                                                <button
                                                    type="button"
                                                    onClick={handleNominatimGeocode}
                                                    disabled={geocoding}
                                                    className="px-4 py-2 text-sm font-medium text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                                                >
                                                    {geocoding ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <MapPin className="w-4 h-4" />}
                                                    Fetch from Address
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={handleGPSDetect}
                                                    disabled={geocoding}
                                                    className="px-4 py-2 text-sm font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors disabled:opacity-50 flex items-center gap-2"
                                                >
                                                    <MapPin className="w-4 h-4" />
                                                    Detect Current GPS
                                                </button>
                                                <span className="text-xs text-gray-500 font-mono ml-auto">
                                                    {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
                                                </span>
                                            </div>

                                            {/* Interactive Leaflet Map */}
                                            <div className="h-72 w-full rounded-xl overflow-hidden border border-gray-200 shadow-inner">
                                                <MapContainer
                                                    center={[formData.latitude || 22.7196, formData.longitude || 75.8577]}
                                                    zoom={formData.latitude ? 15 : 5}
                                                    style={{ height: '100%', width: '100%' }}
                                                    key={`clinic-${mapCenter.lat}-${mapCenter.lng}`}
                                                >
                                                    <TileLayer
                                                        attribution='&copy; OpenStreetMap'
                                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                                    />
                                                    <ClinicMapClickHandler onLocationSet={handleLeafletMapClick} />
                                                    {formData.latitude !== 0 && formData.longitude !== 0 && (
                                                        <Marker position={[formData.latitude, formData.longitude]} />
                                                    )}
                                                </MapContainer>
                                            </div>
                                            <p className="text-xs text-gray-400 text-center">Click on the map to place your clinic pin, or use the buttons above</p>

                                            <div className="grid grid-cols-2 gap-4 pt-2">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
                                                    <input 
                                                        type="number" 
                                                        step="any"
                                                        value={formData.latitude}
                                                        onChange={(e) => handleChange(null, 'latitude', parseFloat(e.target.value) || 0)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
                                                    <input 
                                                        type="number" 
                                                        step="any"
                                                        value={formData.longitude}
                                                        onChange={(e) => handleChange(null, 'longitude', parseFloat(e.target.value) || 0)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ) : !isLoaded ? (
                                        <div className="h-72 bg-gray-100 rounded-xl flex items-center justify-center border border-gray-200 animate-pulse">
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
                                                <span className="text-sm text-gray-500">Loading Map API...</span>
                                            </div>
                                        </div>
                                    ) : loadError ? (
                                        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm flex gap-2">
                                            <AlertCircle className="w-5 h-5 shrink-0" />
                                            <div>
                                                <p className="font-semibold">Error Loading Maps API</p>
                                                <p className="mt-1">Please check your internet connection or API Key configuration.</p>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="flex gap-2 items-center justify-between">
                                                <button
                                                    type="button"
                                                    disabled={geocoding}
                                                    onClick={handleLocateOnMap}
                                                    className="px-4 py-2 text-sm font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                                >
                                                    {geocoding ? (
                                                        <>
                                                            <div className="w-3.5 h-3.5 border-2 border-teal-700 border-t-transparent rounded-full animate-spin" />
                                                            Pinpointing...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <MapPin className="w-4 h-4" />
                                                            Pinpoint Address
                                                        </>
                                                    )}
                                                </button>
                                                <span className="text-xs text-gray-500 font-mono">
                                                    Coordinates: {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
                                                </span>
                                            </div>

                                            <div className="h-72 w-full rounded-xl overflow-hidden border border-gray-200 shadow-inner">
                                                <GoogleMap
                                                    mapContainerClassName="w-full h-full"
                                                    center={mapCenter}
                                                    zoom={15}
                                                    options={{
                                                        mapTypeControl: false,
                                                        streetViewControl: false,
                                                        fullscreenControl: true,
                                                    }}
                                                >
                                                    <MarkerF
                                                        position={{ lat: formData.latitude || defaultCenter.lat, lng: formData.longitude || defaultCenter.lng }}
                                                        draggable={true}
                                                        onDragEnd={handleMarkerDragEnd}
                                                    />
                                                </GoogleMap>
                                            </div>
                                        </div>
                                    )}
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
