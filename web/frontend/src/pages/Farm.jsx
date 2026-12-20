import { useCallback, useEffect, useState } from 'react';
import {
  Droplets,
  Zap,
  Users,
  Wrench,
  CalendarClock,
  MapPin,
  Store,
  Hospital,
  Warehouse,
  PlusCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import FarmMap from '../components/FarmMap';

export default function Farm() {
  const [overview, setOverview] = useState(null);
  const [activity, setActivity] = useState([]);
  const [actionText, setActionText] = useState('');
  const [showAddZone, setShowAddZone] = useState(false);
  const [zoneForm, setZoneForm] = useState({ name: '', crop: 'Tomato', moisture: '65', healthPct: '88', note: '' });
  const [loading, setLoading] = useState(true);

  const loadFarm = useCallback(async () => {
    try {
      const [ovRes, actRes] = await Promise.all([
        api.get('/api/farm/overview'),
        api.get('/api/farm/activity'),
      ]);
      setOverview(ovRes.data);
      setActivity(actRes.data.activity || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFarm();
  }, [loadFarm]);

  useAutoRefresh(loadFarm, 5000);

  const handleIrrigate = async (zoneId) => {
    await api.post(`/api/farm/zones/${zoneId}/irrigate`);
    loadFarm();
  };

  const handleAddZone = async (e) => {
    e.preventDefault();
    if (!zoneForm.name.trim() || !zoneForm.crop.trim()) return;
    await api.post('/api/farm/zones', {
      name: zoneForm.name.trim(),
      crop: zoneForm.crop.trim(),
      moisture: Number(zoneForm.moisture) || 65,
      healthPct: Number(zoneForm.healthPct) || 85,
      note: zoneForm.note.trim(),
    });
    setZoneForm({ name: '', crop: 'Tomato', moisture: '65', healthPct: '88', note: '' });
    setShowAddZone(false);
    loadFarm();
  };

  const handleDeleteZone = async (zoneId) => {
    await api.delete(`/api/farm/zones/${zoneId}`);
    loadFarm();
  };

  const handleLog = async (e) => {
    e.preventDefault();
    if (!actionText.trim()) return;
    await api.post('/api/farm/activity', { action: actionText.trim() });
    setActionText('');
    loadFarm();
  };

  if (loading) return <div className="p-8 text-gray-500">Loading farm overview...</div>;

  const healthScore = overview?.health?.score ?? 85;
  const resources = overview?.resources || {};
  const coords = overview?.coordinates || {};

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-8 animate-fade-up">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            {overview?.farm?.name || 'Farm Overview'} &amp; Zone Monitoring
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Cultivated Area: <strong>{overview?.farm?.cultivatedAcres ?? 12.5} Acres</strong> • Sensors Online: {overview?.farm?.operational}/{overview?.farm?.totalPanels}
          </p>
        </div>
        <button
          onClick={() => setShowAddZone((s) => !s)}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#2E7D32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4CAF50]"
        >
          <Plus size={16} /> {showAddZone ? 'Cancel' : 'Add Farm Zone'}
        </button>
      </header>

      {showAddZone && (
        <form onSubmit={handleAddZone} className="bg-white agro-card border border-gray-100 p-6 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            placeholder="Zone Name (e.g. Zone D) *"
            value={zoneForm.name}
            onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
            className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm"
          />
          <input
            placeholder="Crop (e.g. Cotton) *"
            value={zoneForm.crop}
            onChange={(e) => setZoneForm({ ...zoneForm, crop: e.target.value })}
            className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            max="100"
            placeholder="Moisture %"
            value={zoneForm.moisture}
            onChange={(e) => setZoneForm({ ...zoneForm, moisture: e.target.value })}
            className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            max="100"
            placeholder="Health %"
            value={zoneForm.healthPct}
            onChange={(e) => setZoneForm({ ...zoneForm, healthPct: e.target.value })}
            className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm"
          />
          <input
            placeholder="Notes (optional)"
            value={zoneForm.note}
            onChange={(e) => setZoneForm({ ...zoneForm, note: e.target.value })}
            className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm sm:col-span-3"
          />
          <button type="submit" className="rounded-xl bg-[#2E7D32] py-2 text-sm font-bold text-white hover:bg-[#4CAF50]">
            Save Zone
          </button>
        </form>
      )}

      {/* Progress Ring + Resource Usage */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center gap-4">
          <svg viewBox="0 0 36 36" className="w-16 h-16 shrink-0">
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="#e5e7eb"
              strokeWidth="3.5"
            />
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="#2E7D32"
              strokeWidth="3.5"
              strokeDasharray={`${healthScore}, 100`}
            />
            <text x="18" y="20.5" textAnchor="middle" className="fill-gray-900 text-[9px] font-bold">
              {healthScore}%
            </text>
          </svg>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Crop Health</p>
            <p className="text-base font-extrabold text-[#2E7D32]">{overview?.health?.label}</p>
          </div>
        </div>

        {[
          { icon: Droplets, label: 'Water Usage', val: `${resources.waterLitersToday ?? 4200} L`, sub: `${resources.waterUsagePct ?? 68}% quota`, color: 'text-blue-600 bg-blue-50' },
          { icon: Zap, label: 'Electricity', val: `${resources.electricityKwh ?? 34.5} kWh`, sub: 'Solar + Grid', color: 'text-amber-600 bg-amber-50' },
          { icon: Users, label: 'Labour Active', val: `${resources.labourActive ?? 6} Workers`, sub: 'Morning shift', color: 'text-[#2E7D32] bg-green-50' },
          { icon: Wrench, label: 'Equipment', val: `${resources.equipmentOnline ?? 4} Units`, sub: 'Drip & Pumps OK', color: 'text-purple-600 bg-purple-50' },
        ].map(({ icon: Icon, label, val, sub, color }) => (
          <div key={label} className="bg-white agro-card border border-gray-100 p-4 space-y-2">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}><Icon size={18} /></div>
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-lg font-extrabold text-gray-900">{val}</p>
            <p className="text-[11px] text-gray-400">{sub}</p>
          </div>
        ))}
      </div>

      {/* Farm Zones */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-gray-900">Zone Telemetry ({overview?.zones?.length || 0} Zones)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(overview?.zones || []).map((z) => {
            const indicator =
              z.health_pct >= 85
                ? 'bg-green-500'
                : z.health_pct >= 70
                ? 'bg-yellow-400'
                : z.health_pct >= 55
                ? 'bg-orange-500'
                : 'bg-red-500';
            return (
              <div key={z.id} className="bg-white agro-card border border-gray-100 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-gray-900">{z.name}</h3>
                    <p className="text-xs font-semibold text-[#2E7D32]">{z.crop}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-800">
                      <span className={`h-2.5 w-2.5 rounded-full ${indicator}`} />
                      {z.health_pct}%
                    </span>
                    <button onClick={() => handleDeleteZone(z.id)} title="Remove zone" className="text-gray-400 hover:text-red-500">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <span className="text-gray-400">Temperature</span>
                    <p className="font-bold text-gray-800 mt-0.5">{z.temperature}°C</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <span className="text-gray-400">Humidity</span>
                    <p className="font-bold text-gray-800 mt-0.5">{z.humidity}%</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <span className="text-gray-400">Soil Moisture</span>
                    <p className="font-bold text-gray-800 mt-0.5">{z.moisture}%</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <span className="text-gray-400">Disease Risk</span>
                    <p className="font-bold text-gray-800 mt-0.5">{z.disease_risk}</p>
                  </div>
                </div>

                <p className="text-xs text-gray-500">{z.note}</p>
                <button
                  onClick={() => handleIrrigate(z.id)}
                  className="w-full rounded-xl bg-green-50 py-2 text-xs font-bold text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white transition-colors"
                >
                  Trigger Irrigation Boost
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Today's Schedule + Interactive OpenStreetMap Farm Map */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
            <CalendarClock size={19} className="text-[#2E7D32]" /> Today&apos;s Schedule &amp; Log
          </h2>
          <div className="space-y-2.5">
            {(overview?.schedule || []).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-2xl bg-gray-50 px-4 py-3 text-xs">
                <div>
                  <p className="font-bold text-gray-800">{s.task}</p>
                  <p className="text-gray-400 mt-0.5">{s.time}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 font-bold ${
                  s.status === 'Completed' ? 'bg-green-100 text-[#2E7D32]' : s.status === 'In Progress' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'
                }`}>
                  {s.status}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleLog} className="flex gap-2 pt-2">
            <input
              value={actionText}
              onChange={(e) => setActionText(e.target.value)}
              placeholder="Log custom farm task..."
              className="flex-1 rounded-xl border border-gray-200 px-3.5 py-2 text-sm outline-none focus:border-[#4CAF50]"
            />
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E7D32] px-4 py-2 text-xs font-bold text-white hover:bg-[#4CAF50]">
              <PlusCircle size={15} /> Add
            </button>
          </form>

          {activity.slice(0, 3).map((a) => (
            <div key={a.id} className="text-xs text-gray-600 flex justify-between border-t border-gray-100 pt-2">
              <span>{a.action}</span>
              <span className="text-gray-400">{new Date(a.created_at).toLocaleDateString()}</span>
            </div>
          ))}
        </div>

        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
              <MapPin size={19} className="text-[#2E7D32]" /> Interactive Farm &amp; Nearby Map
            </h2>
            <span className="text-xs text-gray-400">{coords.location || coords.region}</span>
          </div>

          <FarmMap
            latitude={coords.latitude}
            longitude={coords.longitude}
            farmName={overview?.farm?.name}
            zones={overview?.zones || []}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: Store, title: 'Agri Input Shops', detail: 'Krishi Kendra (1.8 km)', color: 'text-[#2E7D32] bg-green-50' },
              { icon: Warehouse, title: 'Cold Storage / Mandi', detail: 'APMC Warehouse (4.5 km)', color: 'text-blue-600 bg-blue-50' },
              { icon: Hospital, title: 'Rural Health / Vet', detail: 'Primary Centre (3.2 km)', color: 'text-red-600 bg-red-50' },
            ].map(({ icon: Icon, title, detail, color }) => (
              <div key={title} className="rounded-2xl border border-gray-100 p-3 space-y-1">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${color}`}><Icon size={14} /></div>
                <p className="text-xs font-bold text-gray-900">{title}</p>
                <p className="text-[11px] text-gray-500">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
