import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Navigation, CheckCircle2, Globe2 } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { getDeviceCoordinates } from '../utils/mobileMedia';

const REGIONS = [
  'Punjab',
  'Tamil Nadu',
  'Karnataka',
  'Maharashtra',
  'Kerala',
  'Andhra Pradesh',
];

export default function LocationPermission() {
  const navigate = useNavigate();
  const { syncUser } = useApp();
  const [detecting, setDetecting] = useState(false);
  const [detected, setDetected] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState('Maharashtra');
  const [error, setError] = useState('');

  const saveRegionFallback = async (regionName) => {
    setDetecting(true);
    setError('');
    try {
      const { data } = await api.post('/api/location/detect', { region: regionName });
      if (data?.user) syncUser(data.user);
      setDetected({
        state: data.detected.state,
        district: data.detected.district,
        region: data.detected.name || regionName,
        soil: data.detected.soil,
        latitude: data.detected.lat ?? data.detected.latitude,
        longitude: data.detected.lon ?? data.detected.longitude,
      });
      localStorage.setItem('agroguard_location_set', '1');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not assign farming region.');
    } finally {
      setDetecting(false);
    }
  };

  const requestGps = async () => {
    setError('');
    setDetecting(true);
    try {
      const coords = await getDeviceCoordinates();
      const { data } = await api.post('/api/location/detect', {
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      if (data?.user) syncUser(data.user);
      setDetected(data.detected);
      localStorage.setItem('agroguard_location_set', '1');
      setDetecting(false);
    } catch (err) {
      if (err.reason === 'denied') {
        setError('Location permission denied — automatically assigned nearest farming region.');
      } else if (err.reason === 'timeout') {
        setError('GPS signal timed out — automatically assigned nearest farming region.');
      } else if (err.reason === 'unsupported') {
        setError('Geolocation is unavailable on this device — assigned nearest farming region.');
      } else {
        setError(err.friendlyMessage || 'GPS location unavailable — assigned nearest farming region.');
      }
      saveRegionFallback(selectedRegion);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAF8] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg bg-white agro-card border border-gray-100 p-7 sm:p-10 space-y-6 animate-fade-up">
        <div className="w-16 h-16 rounded-2xl bg-green-50 text-[#2E7D32] flex items-center justify-center mx-auto">
          <MapPin size={32} />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-gray-900">Detect Your Farming Region</h1>
          <p className="text-sm text-gray-500 mt-2">
            Allow GPS access to tailor temperature, humidity, rainfall, weather alerts, and soil type for your exact district.
          </p>
        </div>

        <button
          onClick={requestGps}
          disabled={detecting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] transition-colors disabled:opacity-60"
        >
          <Navigation size={18} />
          {detecting ? 'Detecting GPS & Region...' : 'Allow Live GPS Location'}
        </button>

        {error && <p className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-800">{error}</p>}

        {detected && (
          <div className="rounded-2xl bg-green-50 border border-green-200 p-4 space-y-1.5 text-sm">
            <div className="flex items-center gap-2 font-bold text-[#2E7D32]">
              <CheckCircle2 size={18} /> Region Configured: {detected.region}
            </div>
            <p className="text-gray-700">State / District: {detected.district}, {detected.state}</p>
            {detected.latitude !== undefined && detected.longitude !== undefined && (
              <p className="text-gray-600 text-xs">
                Coordinates: {Number(detected.latitude).toFixed(4)}°, {Number(detected.longitude).toFixed(4)}°
              </p>
            )}
            <p className="text-gray-600 text-xs">Dominant Soil Type: {detected.soil}</p>
          </div>
        )}

        <div className="border-t border-gray-100 pt-5 space-y-3">
          <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
            <Globe2 size={14} /> Or select farming region manually
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {REGIONS.map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => {
                  setSelectedRegion(reg);
                  saveRegionFallback(reg);
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  (detected?.region || selectedRegion) === reg
                    ? 'border-[#2E7D32] bg-green-50 text-[#2E7D32]'
                    : 'border-gray-200 text-gray-700 hover:border-[#4CAF50]'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => {
            localStorage.setItem('agroguard_location_set', '1');
            navigate('/dashboard');
          }}
          className="w-full rounded-2xl border border-gray-200 py-3 font-bold text-gray-800 hover:border-[#2E7D32] hover:text-[#2E7D32]"
        >
          Continue to Home Dashboard
        </button>
      </div>
    </main>
  );
}
