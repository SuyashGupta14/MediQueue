import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'mediqueue_patient_location';

/**
 * Custom hook: useLocation
 * Detects patient's GPS location using the browser Geolocation API.
 * Also supports manual location setting (search by city/address).
 * Caches last known position in localStorage so repeat visits are instant.
 */
export const useLocation = () => {
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [locationLabel, setLocationLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Restore cached location on mount
  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const { lat: cLat, lng: cLng, label } = JSON.parse(cached);
        if (cLat && cLng) {
          setLat(cLat);
          setLng(cLng);
          setLocationLabel(label || '');
        }
      }
    } catch {}
    setLoading(false);
  }, []);

  const requestLocation = useCallback((isManual = false) => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported by your browser');
      setLoading(false);
      if (isManual) alert('Geolocation is not supported by your browser.');
      return;
    }

    setLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newLat = position.coords.latitude;
        const newLng = position.coords.longitude;
        setLat(newLat);
        setLng(newLng);
        setLocationLabel('Current Location');
        setPermissionDenied(false);
        setLoading(false);

        // Cache for next visit
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ lat: newLat, lng: newLng, label: 'Current Location' }));
        } catch {}
      },
      (err) => {
        setLoading(false);
        let errMsg = '';
        if (err.code === 1) {
          setPermissionDenied(true);
          errMsg = 'Location access denied. Please enable it in your browser settings.';
        } else if (err.code === 2) {
          errMsg = 'Location unavailable. Please check your device GPS.';
        } else {
          errMsg = 'Location request timed out.';
        }
        setError(errMsg);
        if (isManual) alert(errMsg);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes cache
      }
    );
  }, []);

  /**
   * Manually set location from coordinates (e.g. from map click or address search)
   */
  const setManualLocation = useCallback((newLat, newLng, label = '') => {
    setLat(newLat);
    setLng(newLng);
    setLocationLabel(label || `${newLat.toFixed(4)}, ${newLng.toFixed(4)}`);
    setPermissionDenied(false);
    setError(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lat: newLat, lng: newLng, label }));
    } catch {}
  }, []);

  // Auto-request on mount
  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  return { lat, lng, locationLabel, loading, error, permissionDenied, requestLocation, setManualLocation };
};
