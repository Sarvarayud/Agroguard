import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function createPinIcon(color, label) {
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;gap:4px;background:${color};color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;box-shadow:0 4px 10px rgba(0,0,0,0.25);white-space:nowrap;border:2px solid #fff;">${label}</div>`,
    iconSize: [110, 26],
    iconAnchor: [55, 13],
  });
}

export default function FarmMap({ latitude = 18.5204, longitude = 73.8567, farmName = 'Your Farm', zones = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const lat = Number(latitude) || 18.5204;
    const lon = Number(longitude) || 73.8567;

    const map = L.map(containerRef.current, { zoomControl: true }).setView([lat, lon], 13);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    // Farm Center Marker
    L.marker([lat, lon], { icon: createPinIcon('#2E7D32', `🌱 ${farmName}`) })
      .addTo(map)
      .bindPopup(`<b>${farmName}</b><br/>Active Zones: ${zones.length}`);

    // Farm Zone Health Circles
    zones.slice(0, 4).forEach((z, idx) => {
      const offsetLat = lat + (idx - 1) * 0.004;
      const offsetLon = lon + (idx % 2 === 0 ? 0.004 : -0.004);
      const col = z.health_pct >= 85 ? '#2E7D32' : z.health_pct >= 70 ? '#eab308' : '#ef4444';
      L.circle([offsetLat, offsetLon], {
        color: col,
        fillColor: col,
        fillOpacity: 0.25,
        radius: 260,
      })
        .addTo(map)
        .bindPopup(`<b>${z.name} (${z.crop})</b><br/>Health: ${z.health_pct}% • Risk: ${z.disease_risk}`);
    });

    // Nearby Services Pins
    const nearby = [
      { lat: lat + 0.011, lon: lon + 0.014, color: '#2563eb', label: '🏪 Krishi Agri Shop', info: 'Krishi Kendra Inputs (1.8 km)' },
      { lat: lat - 0.014, lon: lon + 0.012, color: '#d97706', label: '🏬 APMC Warehouse', info: 'Cold Storage & Mandi (4.5 km)' },
      { lat: lat + 0.009, lon: lon - 0.016, color: '#dc2626', label: '🏥 Health / Vet', info: 'Primary Rural Centre (3.2 km)' },
    ];
    nearby.forEach((p) => {
      L.marker([p.lat, p.lon], { icon: createPinIcon(p.color, p.label) })
        .addTo(map)
        .bindPopup(p.info);
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [latitude, longitude, farmName, zones]);

  return (
    <div
      ref={containerRef}
      className="w-full h-72 rounded-2xl overflow-hidden border border-gray-200 z-0"
    />
  );
}
