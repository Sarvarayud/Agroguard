import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, MapPin, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const FILTERS = ['All', 'Unread', 'Weather', 'Disease', 'Government'];

const PRIORITY_STYLES = {
  red: 'border-l-4 border-l-red-500 bg-red-50/40',
  orange: 'border-l-4 border-l-orange-500 bg-orange-50/40',
  blue: 'border-l-4 border-l-blue-500 bg-blue-50/40',
  green: 'border-l-4 border-l-[#4CAF50] bg-green-50/40',
};

const BADGE_STYLES = {
  red: 'bg-red-100 text-red-700',
  orange: 'bg-orange-100 text-orange-700',
  blue: 'bg-blue-100 text-blue-700',
  green: 'bg-green-100 text-[#2E7D32]',
};

export default function Alerts() {
  const { refreshAlertsCount } = useApp();
  const [filter, setFilter] = useState('All');
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAlerts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter === 'Unread') params.set('unread', '1');
      else if (filter !== 'All') params.set('category', filter);
      const { data } = await api.get(`/api/alerts?${params.toString()}`);
      setAlerts(data.alerts || []);
      refreshAlertsCount();
    } finally {
      if (!silent) setLoading(false);
    }
  }, [filter, refreshAlertsCount]);

  const silentRefresh = useCallback(() => loadAlerts(true), [loadAlerts]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useAutoRefresh(silentRefresh, 5000);

  const markRead = async (id) => {
    await api.patch(`/api/alerts/${id}/read`);
    loadAlerts();
  };

  const markAllRead = async () => {
    await api.post('/api/alerts/read-all');
    loadAlerts();
  };

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Live Farming Alerts</h1>
          <p className="text-sm text-gray-500 mt-1">Real-time weather warnings, disease outbreaks, pest watches &amp; advisories.</p>
        </div>
        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:border-[#4CAF50]"
        >
          <CheckCheck size={16} className="text-[#2E7D32]" /> Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
              filter === f
                ? 'bg-[#2E7D32] text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:border-[#4CAF50]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading alerts...</p>
      ) : alerts.length === 0 ? (
        <div className="bg-white agro-card border border-gray-100 p-10 text-center text-gray-500">
          <Bell className="mx-auto mb-3 text-gray-300" size={38} />
          No alerts matching &ldquo;{filter}&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={`bg-white agro-card border border-gray-100 p-5 space-y-3 ${PRIORITY_STYLES[a.priority] || ''} ${
                a.is_read ? 'opacity-70' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${BADGE_STYLES[a.priority] || 'bg-gray-100 text-gray-700'}`}>
                    {a.severity} • {a.category}
                  </span>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-semibold text-gray-600">
                    {a.category === 'Government' ? 'Advisory Feed' : 'Simulated Advisory'}
                  </span>
                  <h2 className="font-extrabold text-gray-900">{a.title}</h2>
                </div>
                {!a.is_read && (
                  <button
                    onClick={() => markRead(a.id)}
                    className="rounded-xl bg-white border border-gray-200 px-3 py-1 text-xs font-bold text-[#2E7D32] hover:bg-green-50"
                  >
                    Mark as Read
                  </button>
                )}
              </div>

              <p className="text-sm text-gray-700">{a.description}</p>
              <p className="text-xs font-semibold text-[#2E7D32] bg-white/80 rounded-xl px-3 py-2 border border-gray-100">
                Recommended Action: {a.recommended_action}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1"><MapPin size={13} /> {a.location}</span>
                <span className="inline-flex items-center gap-1"><Clock size={13} /> {new Date(a.created_at).toLocaleString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
