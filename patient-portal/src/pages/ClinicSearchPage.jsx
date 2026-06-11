import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, MapPin, Star, ChevronRight, X, Map, List,
  Navigation, Loader2, SlidersHorizontal, LocateFixed, MapPinned, Crosshair
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import patientAxios from '../utils/axios';
import { useLocation } from '../hooks/useLocation';
import { ClinicMap } from '../components/ClinicMap';

// Fix default Leaflet marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ── Mini Map Click Handler ──────────────────────────────────────────────────
const LocationPickerMap = ({ onLocationSelect }) => {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const RADIUS_OPTIONS = [
  { label: '2 km', value: 2 },
  { label: '5 km', value: 5 },
  { label: '10 km', value: 10 },
  { label: '25 km', value: 25 },
  { label: 'All', value: null },
];

// ── Skeleton Loader ─────────────────────────────────────────────────────────
const ClinicSkeleton = () => (
  <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm animate-pulse">
    <div className="h-40 bg-gray-200" />
    <div className="p-4 space-y-3">
      <div className="h-4 bg-gray-200 rounded w-3/4" />
      <div className="h-3 bg-gray-200 rounded w-1/2" />
      <div className="flex gap-1.5">
        <div className="h-5 bg-gray-200 rounded-full w-16" />
        <div className="h-5 bg-gray-200 rounded-full w-14" />
      </div>
      <div className="h-3 bg-gray-200 rounded w-1/3 mt-3" />
    </div>
  </div>
);

// ── Clinic Card ─────────────────────────────────────────────────────────────
const ClinicCard = ({ clinic }) => {
  const rating = clinic.ratingsCache?.averageRating;
  const reviewCount = clinic.ratingsCache?.totalReviews || 0;
  const imageUrl = clinic.images?.[0]?.url || clinic.images?.[0];

  return (
    <Link
      to={`/clinics/${clinic.slug}`}
      className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 group"
    >
      {/* Image */}
      <div className="h-40 bg-gradient-to-br from-teal-400 to-teal-600 relative overflow-hidden">
        {imageUrl ? (
          <img src={imageUrl} alt={clinic.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-5xl font-bold text-white/20">{clinic.name?.charAt(0)}</span>
          </div>
        )}

        {/* Distance badge */}
        {clinic.distance != null && (
          <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1">
            <Navigation className="w-3 h-3" />
            {clinic.distance} km
          </div>
        )}

        {clinic.bookingSettings?.acceptOnlineBookings && (
          <div className="absolute top-3 right-3 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full font-medium">
            Online Booking
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-gray-900 group-hover:text-teal-700 transition-colors line-clamp-1 text-sm">
            {clinic.name}
          </h3>
          <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-0.5 group-hover:text-teal-600 transition-colors" />
        </div>

        {clinic.address?.city && (
          <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
            <MapPin className="w-3 h-3" />
            {[clinic.address.street, clinic.address.city].filter(Boolean).join(', ')}
          </p>
        )}

        {clinic.treatments?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {clinic.treatments.slice(0, 3).map(t => (
              <span key={t} className="bg-teal-50 text-teal-700 text-xs px-2 py-0.5 rounded-full border border-teal-100">
                {t}
              </span>
            ))}
            {clinic.treatments.length > 3 && (
              <span className="text-xs text-gray-400">+{clinic.treatments.length - 3}</span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
          {rating > 0 ? (
            <div className="flex items-center gap-1 text-sm">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span className="font-medium text-gray-700">{rating.toFixed(1)}</span>
              <span className="text-gray-400 text-xs">({reviewCount})</span>
            </div>
          ) : (
            <span className="text-xs text-gray-400">No reviews yet</span>
          )}
          <span className="text-xs text-teal-600 font-medium">View Details →</span>
        </div>
      </div>
    </Link>
  );
};

// ── Main Page ───────────────────────────────────────────────────────────────
export const ClinicSearchPage = () => {
  const { lat, lng, locationLabel, loading: locationLoading, error: locationError, permissionDenied, requestLocation, setManualLocation } = useLocation();

  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchVal, setSearchVal] = useState('');
  const [query, setQuery] = useState('');
  const [treatment, setTreatment] = useState('');
  const [radiusKm, setRadiusKm] = useState(null); // null = all
  const [treatments, setTreatments] = useState([]);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'
  const [showFilters, setShowFilters] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const observerRef = useRef(null);
  const loadMoreRef = useRef(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [locationSearching, setLocationSearching] = useState(false);

  // Search for a location by address using Nominatim
  const handleLocationSearch = async () => {
    if (!locationSearch.trim()) return;
    setLocationSearching(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationSearch)}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const newLat = parseFloat(data[0].lat);
        const newLng = parseFloat(data[0].lon);
        const label = data[0].display_name?.split(',').slice(0, 2).join(',') || locationSearch;
        setManualLocation(newLat, newLng, label);
        setShowLocationPicker(false);
        setLocationSearch('');
      } else {
        alert('Location not found. Try a different city or address.');
      }
    } catch {
      alert('Failed to search location. Please try again.');
    } finally {
      setLocationSearching(false);
    }
  };

  // Handle mini map click to set location
  const handleMapLocationSelect = async (newLat, newLng) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${newLat}&lon=${newLng}`);
      const data = await res.json();
      const label = data.address ? 
        [data.address.city || data.address.town || data.address.village, data.address.state].filter(Boolean).join(', ') :
        `${newLat.toFixed(4)}, ${newLng.toFixed(4)}`;
      setManualLocation(newLat, newLng, label);
    } catch {
      setManualLocation(newLat, newLng);
    }
  };

  // Load treatment options
  useEffect(() => {
    patientAxios.get('/api/discover/treatments').then(r => setTreatments(r.data.data || [])).catch(() => {});
  }, []);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setQuery(searchVal);
      setPage(1);
    }, 800);
    return () => clearTimeout(handler);
  }, [searchVal]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [treatment, radiusKm, lat, lng]);

  // Fetch clinics
  const fetchClinics = useCallback(async (pageNum = 1, append = false) => {
    if (!append) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (treatment) params.set('treatment', treatment);
      if (lat && lng) {
        params.set('lat', lat);
        params.set('lng', lng);
      }
      if (radiusKm && lat && lng) params.set('radiusKm', radiusKm);
      params.set('page', pageNum);
      params.set('limit', '12');

      const { data } = await patientAxios.get(`/api/discover/clinics?${params}`);
      const newClinics = data.data?.clinics || [];
      const pagination = data.data?.pagination;

      if (append) {
        setClinics(prev => [...prev, ...newClinics]);
      } else {
        setClinics(newClinics);
      }
      setTotal(pagination?.total || newClinics.length);
      setHasMore(pageNum < (pagination?.pages || 1));
    } catch {
      if (!append) setClinics([]);
    } finally {
      setLoading(false);
    }
  }, [query, treatment, lat, lng, radiusKm]);

  useEffect(() => {
    fetchClinics(page, page > 1);
  }, [fetchClinics, page]);

  // Infinite scroll observer
  useEffect(() => {
    if (!loadMoreRef.current || !hasMore) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          setPage(prev => prev + 1);
        }
      },
      { threshold: 0.1 }
    );

    observerRef.current.observe(loadMoreRef.current);
    return () => observerRef.current?.disconnect();
  }, [hasMore, loading]);

  const clearFilters = () => {
    setSearchVal('');
    setQuery('');
    setTreatment('');
    setRadiusKm(null);
    setPage(1);
  };

  const hasFilters = searchVal || treatment || radiusKm;
  const hasLocation = lat && lng;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-end justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Find a Clinic</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {loading ? 'Searching...' : `${total} clinic${total !== 1 ? 's' : ''} found`}
            {hasLocation && !loading && ' near you'}
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex items-center bg-gray-100 rounded-xl p-1 gap-0.5">
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === 'list' ? 'bg-white shadow-sm text-teal-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <List className="w-3.5 h-3.5" /> List
          </button>
          <button
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === 'map' ? 'bg-white shadow-sm text-teal-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Map className="w-3.5 h-3.5" /> Map
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3 mb-4 shadow-sm">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              placeholder="Search clinics, doctors, or treatments..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          {/* Filter toggle (mobile) */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${
              showFilters || hasFilters
                ? 'bg-teal-50 border-teal-300 text-teal-700'
                : 'border-gray-300 text-gray-500 hover:border-teal-400'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
            {/* Treatment filter */}
            <select
              value={treatment}
              onChange={e => setTreatment(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
            >
              <option value="">All Specialties</option>
              {treatments.map(t => <option key={t} value={t}>{t}</option>)}
            </select>

            {/* Radius filter — only if location is available */}
            {hasLocation && (
              <div className="flex items-center gap-1 bg-gray-50 rounded-xl px-1 border border-gray-200">
                {RADIUS_OPTIONS.map(opt => (
                  <button
                    key={opt.label}
                    onClick={() => setRadiusKm(opt.value)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      radiusKm === opt.value
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {hasFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 px-3 py-2 text-xs text-red-500 hover:bg-red-50 rounded-xl border border-red-200 transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Clear all
              </button>
            )}
          </div>
        )}
      </div>

      {/* Location Bar */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm">
            <MapPinned className="w-4 h-4 text-teal-600 shrink-0" />
            {hasLocation ? (
              <span className="text-gray-700">
                Searching near: <span className="font-medium text-teal-700">{locationLabel || 'Your location'}</span>
              </span>
            ) : (
              <span className="text-gray-500">
                {permissionDenied ? 'Location denied — set manually or search by city' : 'Set your location to see nearby clinics'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => requestLocation(true)}
              disabled={locationLoading}
              className="shrink-0 px-2.5 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-1 disabled:opacity-50"
              title="Use GPS"
            >
              {locationLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
              {locationLoading ? 'Locating...' : 'GPS'}
            </button>
            <button
              onClick={() => setShowLocationPicker(!showLocationPicker)}
              className={`shrink-0 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 ${
                showLocationPicker ? 'bg-teal-100 text-teal-700 border border-teal-300' : 'bg-teal-50 text-teal-600 hover:bg-teal-100 border border-teal-200'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" /> Change
            </button>
          </div>
        </div>

        {/* Expanded Location Picker */}
        {showLocationPicker && (
          <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
            {/* Address search */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  value={locationSearch}
                  onChange={e => setLocationSearch(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleLocationSearch()}
                  placeholder="Type a city or address (e.g. Mumbai, Delhi, Indore)..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
              <button
                onClick={handleLocationSearch}
                disabled={locationSearching || !locationSearch.trim()}
                className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                {locationSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
                Set
              </button>
            </div>

            {/* Mini Map — click to set location */}
            <div className="rounded-xl overflow-hidden border border-gray-200" style={{ height: '200px' }}>
              <MapContainer
                center={[lat || 22.7196, lng || 75.8577]}
                zoom={5}
                style={{ height: '100%', width: '100%' }}
                key={`picker-${lat}-${lng}`}
              >
                <TileLayer
                  attribution='&copy; OpenStreetMap'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <LocationPickerMap onLocationSelect={handleMapLocationSelect} />
                {hasLocation && <Marker position={[lat, lng]} />}
              </MapContainer>
            </div>
            <p className="text-xs text-gray-400 text-center">Click anywhere on the map to set your location</p>
          </div>
        )}
      </div>

      {/* Map View */}
      {viewMode === 'map' && (
        <div className="mb-6">
          <ClinicMap clinics={clinics} patientLat={lat} patientLng={lng} />
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <>
          {loading && page === 1 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <ClinicSkeleton key={i} />
              ))}
            </div>
          ) : clinics.length === 0 ? (
            <div className="text-center py-20">
              <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-700 mb-1">No clinics found</h3>
              <p className="text-gray-400 text-sm mb-4">
                {radiusKm
                  ? `No clinics within ${radiusKm} km. Try expanding your search area.`
                  : 'Try adjusting your search or filters'}
              </p>
              {hasFilters && (
                <button onClick={clearFilters} className="text-teal-600 text-sm hover:underline font-medium">
                  Clear all filters
                </button>
              )}
              {radiusKm && (
                <button
                  onClick={() => setRadiusKm(null)}
                  className="block mx-auto mt-2 text-blue-600 text-sm hover:underline"
                >
                  Search all distances
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clinics.map(clinic => (
                  <ClinicCard key={clinic._id} clinic={clinic} />
                ))}
              </div>

              {/* Infinite scroll trigger */}
              {hasMore && (
                <div ref={loadMoreRef} className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
                </div>
              )}

              {!hasMore && clinics.length > 0 && (
                <p className="text-center text-gray-400 text-sm py-8">
                  You've seen all {total} clinics
                </p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
