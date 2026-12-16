import { useEffect, useState } from 'react';
import { CloudSun, Droplets, Wind, Gauge, Sun, CloudRain, Activity, MapPin } from 'lucide-react';
import { api } from '../api/client';

export default function Weather() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWeather = () => {
    setLoading(true);
    setError('');
    api
      .get('/api/weather')
      .then((res) => setWeather(res.data))
      .catch((err) => setError(err.response?.data?.error || err.friendlyMessage || 'Failed to load live weather forecast.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWeather();
  }, []);

  if (loading) return <div className="p-8 text-gray-500">Loading live weather...</div>;

  if (error && !weather) {
    return (
      <div className="p-6 max-w-xl mx-auto mt-8 bg-white agro-card border border-red-200 text-center space-y-4">
        <p className="text-sm font-semibold text-red-600">{error}</p>
        <button
          onClick={loadWeather}
          className="rounded-2xl bg-[#2E7D32] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#4CAF50]"
        >
          Retry Weather
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Weather Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Hourly &amp; 7-day agricultural forecast, AQI, UV &amp; regional heat view.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700">
          <MapPin size={15} className="text-[#2E7D32]" /> {weather?.location} ({weather?.region})
        </span>
      </div>

      {/* Main Forecast Hero */}
      <div className="rounded-[24px] bg-gradient-to-br from-blue-600 via-sky-600 to-teal-500 p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
              {weather?.live ? 'Live Open-Meteo Telemetry' : 'Regional Weather Model'}
            </span>
            <p className="text-6xl font-black mt-3">{weather?.temperature}°C</p>
            <p className="text-sky-100 font-semibold mt-1">
              {weather?.condition} • High {weather?.high}° / Low {weather?.low}°
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 flex-1 max-w-xl">
            {[
              { icon: CloudRain, label: 'Rain Prob', val: `${weather?.rainProbability}%` },
              { icon: Droplets, label: 'Humidity', val: `${weather?.humidity}%` },
              { icon: Wind, label: 'Wind', val: `${weather?.windKmh} km/h` },
              { icon: Gauge, label: 'Pressure', val: `${weather?.pressurePa} hPa` },
              { icon: Sun, label: 'UV Index', val: `${weather?.uvIndex}` },
              { icon: Activity, label: 'Air Quality (AQI)', val: `${weather?.aqi} (Good)` },
            ].map(({ icon: Icon, label, val }) => (
              <div key={label} className="rounded-2xl bg-white/15 backdrop-blur-sm p-3">
                <div className="flex items-center gap-1.5 text-xs text-sky-100"><Icon size={14} /> {label}</div>
                <p className="font-bold text-sm mt-1">{val}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Hourly Forecast */}
      <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-gray-900">Hourly Forecast (Next 12 Hours)</h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {(weather?.hourly || []).map((h, i) => (
            <div key={i} className="min-w-[88px] rounded-2xl border border-gray-100 bg-gray-50 p-3 text-center space-y-1.5">
              <p className="text-xs font-semibold text-gray-500">{h.time}</p>
              <CloudSun size={22} className="mx-auto text-amber-500" />
              <p className="text-base font-extrabold text-gray-900">{h.temp}°C</p>
              <p className="text-[11px] font-semibold text-blue-600">{h.rainProb}% rain</p>
            </div>
          ))}
        </div>
      </div>

      {/* 7-Day Forecast + Regional Radar/Heat Map */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white agro-card border border-gray-100 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-gray-900">7-Day Forecast</h2>
          {(weather?.daily || []).map((d, i) => (
            <div key={i} className="flex items-center justify-between rounded-2xl border border-gray-100 px-4 py-3 text-sm">
              <span className="font-bold text-gray-800 w-16">{d.day}</span>
              <span className="text-xs text-gray-500 flex-1">{d.condition}</span>
              <span className="text-xs font-semibold text-blue-600 w-20 text-center">{d.rainProb}% rain</span>
              <span className="font-extrabold text-gray-900">{d.high}° / {d.low}°</span>
            </div>
          ))}
        </div>

        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900">Heat &amp; Precipitation Radar Layer</h2>
          <div className="relative h-64 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-100 via-amber-100 to-blue-200 border border-gray-200 flex items-center justify-center">
            <div className="absolute w-44 h-44 rounded-full bg-orange-400/30 blur-2xl -top-6 -left-6" />
            <div className="absolute w-48 h-48 rounded-full bg-blue-500/30 blur-2xl bottom-0 right-0" />
            <div className="relative text-center bg-white/85 backdrop-blur-md rounded-2xl px-6 py-4 shadow-md border border-white">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">{weather?.region} Agri Radar</p>
              <p className="text-lg font-extrabold text-gray-900 mt-1">
                {weather?.temperature}°C Thermal • {weather?.rainProbability}% Rain Band
              </p>
              <p className="text-xs text-gray-500 mt-1">Soil Profile: {weather?.soilType}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
