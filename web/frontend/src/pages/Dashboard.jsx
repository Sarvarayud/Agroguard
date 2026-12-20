import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  TrendingUp,
  CloudSun,
  Store,
  Tractor,
  Bell,
  ShieldAlert,
  Landmark,
  Wallet,
  Settings,
  Droplets,
  Wind,
  Gauge,
  Sun,
  Sunrise,
  MapPin,
  CloudRain,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

export default function Dashboard() {
  const { user, t } = useApp();
  const firstName = (user?.full_name || user?.fullName || 'Farmer').split(' ')[0];
  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const [overview, setOverview] = useState(null);
  const [stats, setStats] = useState(null);
  const [weather, setWeather] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const [ovRes, stRes, wRes, alRes] = await Promise.all([
        api.get('/api/farm/overview'),
        api.get('/api/stats'),
        api.get('/api/weather'),
        api.get('/api/alerts'),
      ]);
      setOverview(ovRes.data);
      setStats(stRes.data);
      setWeather(wRes.data);
      setAlerts((alRes.data?.alerts || []).slice(0, 3));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useAutoRefresh(loadDashboard, 5000);

  const quickFeatures = [
    { to: '/disease', icon: Camera, label: t('diseaseDetection'), color: 'bg-green-50 text-[#2E7D32]' },
    { to: '/yield', icon: TrendingUp, label: t('yieldPrediction'), color: 'bg-blue-50 text-blue-600' },
    { to: '/weather', icon: CloudSun, label: t('weather'), color: 'bg-sky-50 text-sky-600' },
    { to: '/market', icon: Store, label: t('market'), color: 'bg-amber-50 text-amber-600' },
    { to: '/farm', icon: Tractor, label: t('farm'), color: 'bg-emerald-50 text-emerald-700' },
    { to: '/alerts', icon: Bell, label: t('alerts'), color: 'bg-red-50 text-red-600' },
    { to: '/safety', icon: ShieldAlert, label: t('safety'), color: 'bg-orange-50 text-orange-600' },
    { to: '/schemes', icon: Landmark, label: t('schemes'), color: 'bg-indigo-50 text-indigo-600' },
    { to: '/expenses', icon: Wallet, label: t('expenses'), color: 'bg-teal-50 text-teal-700' },
    { to: '/settings', icon: Settings, label: t('settings'), color: 'bg-gray-100 text-gray-700' },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-fade-up">
      {/* Greeting Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">{todayStr}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">
            {t('goodMorning')}, {firstName}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {overview?.farm?.name || 'Smart Farm'} • {weather?.region || user?.region || 'Maharashtra'} ({weather?.soilType || user?.soil_type || 'Loamy'} soil)
          </p>
        </div>
        <Link
          to="/location"
          className="inline-flex items-center gap-2 rounded-full bg-white border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:border-[#4CAF50]"
        >
          <MapPin size={15} className="text-[#2E7D32]" />
          {weather?.location || user?.location || 'Detect Region'}
        </Link>
      </header>

      {/* Premium Weather Card */}
      <section className="rounded-[24px] bg-gradient-to-br from-[#2E7D32] via-[#388E3C] to-[#4CAF50] p-6 sm:p-8 text-white shadow-xl shadow-green-900/15">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1.8fr] gap-6 items-center">
          <div className="flex items-center justify-between lg:justify-start lg:gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                <CloudSun size={14} /> {weather?.live ? 'Live Open-Meteo' : 'Regional Forecast'}
              </span>
              <div className="mt-3 text-5xl sm:text-6xl font-black tracking-tight">
                {loading || !weather ? '--' : `${weather.temperature}°C`}
              </div>
              <p className="text-green-50 font-semibold mt-1">
                {weather?.condition || 'Humid'} • H:{weather?.high ?? 32}° L:{weather?.low ?? 21}°
              </p>
            </div>
            <CloudSun size={74} className="text-yellow-200 animate-float-leaf shrink-0" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { icon: Droplets, label: 'Humidity', val: `${weather?.humidity ?? 68}%` },
              { icon: CloudRain, label: 'Rain Chance', val: `${weather?.rainProbability ?? 20}%` },
              { icon: Wind, label: 'Wind Speed', val: `${weather?.windKmh ?? 12} km/h` },
              { icon: Gauge, label: 'Pressure', val: `${weather?.pressurePa ?? 1011} hPa` },
              { icon: Sun, label: 'UV Index', val: `${weather?.uvIndex ?? 5} (Mod)` },
              { icon: Sunrise, label: 'Sun', val: `${weather?.sunrise ?? '6:05 am'} / ${weather?.sunset ?? '6:28 pm'}` },
            ].map(({ icon: Icon, label, val }) => (
              <div key={label} className="rounded-2xl bg-white/15 backdrop-blur-sm px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-xs text-green-100">
                  <Icon size={14} /> {label}
                </div>
                <p className="font-bold text-sm mt-1 truncate">{val}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500">Overall Crop Health</p>
            <p className="text-2xl font-extrabold text-[#2E7D32] mt-1">{overview?.health?.score ?? 88}%</p>
            <p className="text-xs text-gray-400 mt-0.5">{overview?.health?.label || 'Good'}</p>
          </div>
          <span className="rounded-2xl bg-green-50 px-3 py-1.5 text-xs font-bold text-[#2E7D32]">
            {overview?.zones?.length || 3} Zones
          </span>
        </div>

        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500">Latest Yield Forecast</p>
            <p className="text-2xl font-extrabold text-blue-600 mt-1">{stats?.totalYieldTons ?? 4.8} Tons</p>
            <p className="text-xs text-gray-400 mt-0.5">{stats?.latestYieldCrop || 'ML Model Ready'}</p>
          </div>
          <Link to="/yield" className="rounded-2xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-600">
            Predict
          </Link>
        </div>

        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500">Disease & Alert Status</p>
            <p className="text-2xl font-extrabold text-orange-600 mt-1">{stats?.diseaseRisk || 'Low'}</p>
            <p className="text-xs text-gray-400 mt-0.5">{stats?.diseaseCases ?? 0} scans • {stats?.unreadAlerts ?? 0} unread alerts</p>
          </div>
          <Link to="/alerts" className="rounded-2xl bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-600">
            View
          </Link>
        </div>
      </section>

      {/* Quick Features */}
      <section>
        <h2 className="text-lg font-extrabold text-gray-900 mb-4">{t('quickFeatures')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {quickFeatures.map(({ to, icon: Icon, label, color }) => (
            <Link
              key={to}
              to={to}
              className="bg-white agro-card border border-gray-100 p-4 flex flex-col items-center text-center gap-2.5 hover:border-[#4CAF50] hover:-translate-y-0.5 transition-all"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${color}`}>
                <Icon size={22} />
              </div>
              <span className="text-xs sm:text-sm font-bold text-gray-800">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Farm Zones + Live Alerts Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-gray-900">Farm Zones</h2>
            <Link to="/farm" className="text-xs font-bold text-[#2E7D32] hover:underline">Manage all</Link>
          </div>
          <div className="space-y-3">
            {(overview?.zones || []).map((z) => (
              <div key={z.id} className="rounded-2xl border border-gray-100 p-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-gray-900">{z.name} — {z.crop}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Moisture {z.moisture}% • Temp {z.temperature}°C • Risk: {z.disease_risk}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                  z.health_pct >= 85
                    ? 'bg-green-100 text-[#2E7D32]'
                    : z.health_pct >= 70
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-red-100 text-red-700'
                }`}>
                  {z.health_pct}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-gray-900">Priority Alerts</h2>
            <Link to="/alerts" className="text-xs font-bold text-[#2E7D32] hover:underline">Open Alerts</Link>
          </div>
          <div className="space-y-3">
            {alerts.map((a) => (
              <div key={a.id} className="rounded-2xl border border-gray-100 p-4 flex items-start gap-3">
                <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${
                  a.priority === 'red'
                    ? 'bg-red-500'
                    : a.priority === 'orange'
                    ? 'bg-orange-500'
                    : a.priority === 'blue'
                    ? 'bg-blue-500'
                    : 'bg-green-500'
                }`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-gray-900 truncate">{a.title}</p>
                    <span className="text-[11px] font-semibold text-gray-400">{a.category}</span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{a.recommended_action}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
