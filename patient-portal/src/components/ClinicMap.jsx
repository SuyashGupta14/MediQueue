import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { Star, MapPin, Navigation } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icon issue in bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom teal marker for clinics
const clinicIcon = new L.DivIcon({
  html: `<div style="
    width: 32px; height: 32px;
    background: #0d9488;
    border: 3px solid white;
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    display: flex; align-items: center; justify-content: center;
  "><div style="transform:rotate(45deg);color:white;font-size:14px;font-weight:bold;">+</div></div>`,
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -34],
});

// Blue pulsing dot for patient's current position
const patientIcon = new L.DivIcon({
  html: `<div style="position:relative;">
    <div style="
      width: 16px; height: 16px;
      background: #3b82f6;
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 0 0 3px rgba(59,130,246,0.3);
    "></div>
  </div>`,
  className: '',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

// Auto-fit bounds to show all markers
const FitBounds = ({ clinics, patientLat, patientLng }) => {
  const map = useMap();
  
  React.useEffect(() => {
    const points = clinics
      .filter(c => c.location?.coordinates?.[1] && c.location?.coordinates?.[0])
      .map(c => [c.location.coordinates[1], c.location.coordinates[0]]);
    
    if (patientLat && patientLng) {
      points.push([patientLat, patientLng]);
    }
    
    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    }
  }, [clinics, patientLat, patientLng, map]);

  return null;
};

/**
 * ClinicMap — Renders clinics on a Leaflet/OpenStreetMap.
 * Uses free OpenStreetMap tiles (no API key needed).
 * When user adds VITE_GOOGLE_MAPS_KEY in .env, the whole app
 * can be switched to Google Maps in future — backend stays the same.
 */
export const ClinicMap = ({ clinics = [], patientLat, patientLng }) => {
  // Default center: patient's location or India center
  const center = useMemo(() => {
    if (patientLat && patientLng) return [patientLat, patientLng];
    // Fallback: center of India
    return [20.5937, 78.9629];
  }, [patientLat, patientLng]);

  const defaultZoom = patientLat ? 12 : 5;

  return (
    <div className="w-full h-[400px] sm:h-[500px] rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
      <MapContainer
        center={center}
        zoom={defaultZoom}
        className="w-full h-full z-0"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBounds clinics={clinics} patientLat={patientLat} patientLng={patientLng} />

        {/* Patient's blue dot */}
        {patientLat && patientLng && (
          <Marker position={[patientLat, patientLng]} icon={patientIcon}>
            <Popup>
              <div className="text-center text-sm font-medium">📍 You are here</div>
            </Popup>
          </Marker>
        )}

        {/* Clinic markers */}
        {clinics
          .filter(c => c.location?.coordinates?.[1] && c.location?.coordinates?.[0])
          .map(clinic => (
            <Marker
              key={clinic._id}
              position={[clinic.location.coordinates[1], clinic.location.coordinates[0]]}
              icon={clinicIcon}
            >
              <Popup>
                <div className="min-w-[180px]">
                  <p className="font-semibold text-gray-900 text-sm mb-1">{clinic.name}</p>
                  
                  {clinic.address?.city && (
                    <p className="text-xs text-gray-400 flex items-center gap-1 mb-1">
                      <MapPin className="w-3 h-3" /> {clinic.address.city}
                    </p>
                  )}
                  
                  {clinic.ratingsCache?.averageRating > 0 && (
                    <div className="flex items-center gap-1 text-xs mb-2">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                      <span className="font-medium">{clinic.ratingsCache.averageRating.toFixed(1)}</span>
                    </div>
                  )}

                  {clinic.distance != null && (
                    <p className="text-xs text-teal-600 font-medium mb-2 flex items-center gap-1">
                      <Navigation className="w-3 h-3" /> {clinic.distance} km away
                    </p>
                  )}

                  <Link
                    to={`/clinics/${clinic.slug}`}
                    className="block text-center text-xs bg-teal-600 text-white px-3 py-1.5 rounded-lg hover:bg-teal-700 transition-colors font-medium"
                  >
                    View & Book
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
};
