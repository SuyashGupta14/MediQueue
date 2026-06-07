import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'mediqueue_patient_location';

/**
 * Custom hook: useLocation
 * Detects patient's GPS location using the browser Geolocation API.
 * Caches last known position in localStorage so repeat visits are instant.
 */
export const useLocation = () => {
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Restore cached location on mount
  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const { lat: cLat, lng: cLng } = JSON.parse(cached);
        if (cLat && cLng) {
          setLat(cLat);
          setLng(cLng);
        }
      }
    } catch {}
    setLoading(false);
  }, []);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported by your browser');
      setLoading(false);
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
        setPermissionDenied(false);
        setLoading(false);

        // Cache for next visit
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ lat: newLat, lng: newLng }));
        } catch {}
      },
      (err) => {
        setLoading(false);
        if (err.code === 1) {
          setPermissionDenied(true);
          setError('Location access denied');
        } else if (err.code === 2) {
          setError('Location unavailable');
        } else {
          setError('Location request timed out');
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes cache
      }
    );
  }, []);

  // Auto-request on mount
  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  return { lat, lng, loading, error, permissionDenied, requestLocation };
};
