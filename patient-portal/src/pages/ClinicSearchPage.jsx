import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Star, ChevronRight, Loader2, Filter, X } from 'lucide-react';
import patientAxios from '../utils/axios';

export const ClinicSearchPage = () => {
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [searchVal, setSearchVal] = useState('');
  const [city, setCity] = useState('');
  const [treatment, setTreatment] = useState('');
  const [cities, setCities] = useState([]);
  const [treatments, setTreatments] = useState([]);

  // Load filter options
  useEffect(() => {
    patientAxios.get('/api/discover/cities').then(r => setCities(r.data.data || [])).catch(() => {});
    patientAxios.get('/api/discover/treatments').then(r => setTreatments(r.data.data || [])).catch(() => {});
  }, []);

  // Debounce search input to avoid API calls on every keystroke
  useEffect(() => {
    const handler = setTimeout(() => {
      setQuery(searchVal);
    }, 450);

    return () => clearTimeout(handler);
  }, [searchVal]);

  const fetchClinics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set('search', query);
      if (city) params.set('city', city);
      if (treatment) params.set('treatment', treatment);
      const { data } = await patientAxios.get(`/api/discover/clinics?${params}`);
      setClinics(data.data?.clinics || data.data || []);
    } catch {
      setClinics([]);
    } finally {
      setLoading(false);
    }
  }, [query, city, treatment]);

  useEffect(() => {
    fetchClinics();
  }, [fetchClinics]);

  const clearFilters = () => { setSearchVal(''); setQuery(''); setCity(''); setTreatment(''); };
  const hasFilters = searchVal || city || treatment;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Find a Clinic</h1>
        <p className="text-gray-500 text-sm">Search {clinics.length > 0 ? clinics.length : ''} clinics near you</p>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-6 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              placeholder="Search by clinic name or doctor..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          {/* City filter */}
          <select
            value={city}
            onChange={e => setCity(e.target.value)}
            className="px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white min-w-[140px]"
          >
            <option value="">All Cities</option>
            {cities.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          {/* Treatment filter */}
          <select
            value={treatment}
            onChange={e => setTreatment(e.target.value)}
            className="px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white min-w-[160px]"
          >
            <option value="">All Specialties</option>
            {treatments.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          {hasFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1.5 px-3 py-2.5 text-sm text-red-500 hover:bg-red-50 rounded-xl transition-colors border border-red-200">
              <X className="w-4 h-4" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
        </div>
      ) : clinics.length === 0 ? (
        <div className="text-center py-20">
          <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="font-semibold text-gray-700 mb-1">No clinics found</h3>
          <p className="text-gray-400 text-sm">Try adjusting your search or filters</p>
          {hasFilters && (
            <button onClick={clearFilters} className="mt-4 text-teal-600 text-sm hover:underline">
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clinics.map((clinic) => (
            <Link
              key={clinic._id}
              to={`/clinics/${clinic.slug}`}
              className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 group"
            >
              {/* Clinic image or placeholder */}
              <div className="h-40 bg-gradient-to-br from-teal-400 to-teal-600 relative overflow-hidden">
                {clinic.images?.[0] ? (
                  <img src={clinic.images[0]} alt={clinic.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-4xl font-bold text-white/30">{clinic.name?.charAt(0)}</span>
                  </div>
                )}
                {clinic.isPortalEnabled && (
                  <div className="absolute top-3 right-3 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full font-medium">
                    Online Booking
                  </div>
                )}
              </div>

              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-gray-900 group-hover:text-teal-700 transition-colors line-clamp-1">
                    {clinic.name}
                  </h3>
                  <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-0.5 group-hover:text-teal-600 transition-colors" />
                </div>

                {clinic.address?.city && (
                  <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                    <MapPin className="w-3 h-3" />
                    {clinic.address.city}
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
                      <span className="text-xs text-gray-400">+{clinic.treatments.length - 3} more</span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                  {clinic.averageRating != null ? (
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span className="font-medium text-gray-700">{clinic.averageRating.toFixed(1)}</span>
                      <span className="text-gray-400 text-xs">({clinic.reviewCount || 0})</span>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">No reviews yet</span>
                  )}
                  <span className="text-xs text-teal-600 font-medium">View Details →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
