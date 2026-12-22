import React, { useState } from 'react';
import { Crosshair, MapPin, ExternalLink, Loader2 } from 'lucide-react';

// Bounding box for the interactive civic zone map
const BOUNDS = {
  minLat: 17.430,
  maxLat: 17.452,
  minLng: 78.380,
  maxLng: 78.412,
};

const LANDMARKS = [
  { name: 'Central Bus Stand', ward: 'Ward 5', lat: 17.4388, lng: 78.3965 },
  { name: 'Gandhi Circle', ward: 'Ward 7', lat: 17.4412, lng: 78.3915 },
  { name: 'Govt High School', ward: 'Ward 3', lat: 17.4348, lng: 78.4011 },
  { name: 'Lakeview Apts', ward: 'Ward 12', lat: 17.4478, lng: 78.3842 },
  { name: 'Nehru Park', ward: 'Ward 9', lat: 17.4452, lng: 78.4046 },
  { name: 'Railway Station', ward: 'Ward 2', lat: 17.4335, lng: 78.3885 },
];

function coordsToSvg(lat, lng) {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 600;
  const y = ((BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 240;
  return {
    x: Math.max(12, Math.min(588, x)),
    y: Math.max(12, Math.min(228, y)),
  };
}

function svgToCoords(x, y) {
  const lng = BOUNDS.minLng + (x / 600) * (BOUNDS.maxLng - BOUNDS.minLng);
  const lat = BOUNDS.maxLat - (y / 240) * (BOUNDS.maxLat - BOUNDS.minLat);
  return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
}

export function LocationPicker({
  address,
  latitude,
  longitude,
  source,
  onChange,
}) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const handleUseGps = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser. Enter an address or click the map.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        onChange({
          address: address || `GPS Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          latitude: lat,
          longitude: lng,
          source: 'gps',
        });
        setLocating(false);
      },
      (err) => {
        setGeoError(
          err.code === 1
            ? 'Location permission denied. You can click the map or enter the address manually.'
            : 'Unable to fetch GPS signal. Please select on the map or enter an address.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 600;
    const y = ((e.clientY - rect.top) / rect.height) * 240;
    const coords = svgToCoords(x, y);

    // Snap address suggestion to nearest landmark
    let nearest = LANDMARKS[0];
    let bestDist = Infinity;
    for (const lm of LANDMARKS) {
      const dist = Math.hypot(lm.lat - coords.lat, lm.lng - coords.lng);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = lm;
      }
    }

    onChange({
      address: `Near ${nearest.name}, ${nearest.ward}`,
      latitude: coords.lat,
      longitude: coords.lng,
      source: 'map',
    });
  };

  const pinPos =
    latitude !== null && longitude !== null && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
      ? coordsToSvg(Number(latitude), Number(longitude))
      : null;

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleUseGps} disabled={locating}>
          {locating ? <Loader2 size={14} className="spin" /> : <Crosshair size={14} />}
          {locating ? 'Locating…' : 'Use My GPS Location'}
        </button>
        <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', alignSelf: 'center' }}>
          or click a point on the ward map below
        </span>
      </div>

      {geoError && (
        <div className="alert alert-error" style={{ padding: '8px 12px', fontSize: '0.8rem', marginBottom: 10 }}>
          {geoError}
        </div>
      )}

      <div className="map-box" title="Click anywhere to set complaint pin">
        <svg viewBox="0 0 600 240" className="map-svg" onClick={handleMapClick}>
          {/* Base city zone background */}
          <rect width="600" height="240" fill="#eef4f7" />

          {/* Green parks */}
          <rect x="420" y="34" width="96" height="62" rx="10" fill="#dcfce7" stroke="#bbf7d0" />
          <rect x="34" y="18" width="84" height="54" rx="10" fill="#e0f2fe" stroke="#bae6fd" />
          <text x="76" y="49" fontSize="9" fill="#0369a1" textAnchor="middle" fontWeight="600">Lakeview</text>

          {/* Grid blocks */}
          <g stroke="#dce5ec" strokeWidth="1">
            {[60, 120, 180].map((y) => <line key={y} x1="0" y1={y} x2="600" y2={y} />)}
            {[100, 200, 300, 400, 500].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="240" />)}
          </g>

          {/* Arterial roads */}
          <path d="M0 132 L600 116" stroke="#ffffff" strokeWidth="11" />
          <path d="M0 132 L600 116" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="6 6" />
          <path d="M225 0 L248 240" stroke="#ffffff" strokeWidth="10" />
          <path d="M398 0 L382 240" stroke="#ffffff" strokeWidth="8" />
          <path d="M0 190 L600 198" stroke="#ffffff" strokeWidth="7" />

          {/* Landmarks */}
          {LANDMARKS.map((lm) => {
            const p = coordsToSvg(lm.lat, lm.lng);
            return (
              <g key={lm.name} style={{ pointerEvents: 'none' }}>
                <circle cx={p.x} cy={p.y} r="4.5" fill="#475569" stroke="#fff" strokeWidth="1.5" />
                <text
                  x={p.x}
                  y={p.y - 8}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#334155"
                  textAnchor="middle"
                >
                  {lm.name}
                </text>
              </g>
            );
          })}

          {/* Selected Pin */}
          {pinPos && (
            <g transform={`translate(${pinPos.x}, ${pinPos.y})`} style={{ pointerEvents: 'none' }}>
              <circle r="14" fill="rgba(15, 118, 110, 0.2)" />
              <path
                d="M0 -24 C-8 -24 -13 -18 -13 -11 C-13 -3 0 0 0 0 C0 0 13 -3 13 -11 C13 -18 8 -24 0 -24 Z"
                fill="#0f766e"
                stroke="#fff"
                strokeWidth="2"
              />
              <circle cy="-12" r="4" fill="#fff" />
            </g>
          )}
        </svg>

        <div className="map-overlay-bar">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <MapPin size={13} color="var(--primary)" />
            {latitude !== null && longitude !== null ? (
              <span className="mono" style={{ fontSize: '0.75rem' }}>
                {Number(latitude).toFixed(4)}, {Number(longitude).toFixed(4)} ({source})
              </span>
            ) : (
              'Click map to pin location'
            )}
          </span>
          {latitude !== null && longitude !== null && (
            <a
              href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`}
              target="_blank"
              rel="noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--primary)', fontWeight: 600 }}
            >
              OpenStreetMap <ExternalLink size={11} />
            </a>
          )}
        </div>
      </div>

      <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
        <input
          type="text"
          className="input"
          placeholder="Street address, landmark, or ward number (e.g., Central Bus Stand, East Gate, Ward 5)"
          value={address}
          onChange={(e) =>
            onChange({
              address: e.target.value,
              latitude,
              longitude,
              source: source === 'gps' ? 'gps' : 'address',
            })
          }
          required
        />
      </div>
    </div>
  );
}
