import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import { api } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

export default function Analytics() {
  const [data, setData] = useState({ reports: [], yields: [], transactions: [] });
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await api.get('/api/analytics');
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useAutoRefresh(loadAnalytics, 5000);

  const exportCsv = () => {
    const rows = [
      ['Type', 'Crop', 'Metric', 'Value', 'Date'],
      ...data.reports.map((r) => ['Disease', r.crop, r.disease_name, `${r.severity} (${r.confidence})`, r.created_at]),
      ...data.yields.map((y) => ['Yield', y.crop, `${y.area} Acres`, `${y.expected_yield} Tons`, y.created_at]),
      ...data.transactions.map((t) => [t.type, t.crop, t.category, `INR ${t.amount}`, t.tx_date]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agroguard-analytics-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="p-8 text-gray-500">Loading analytics...</div>;

  const diseaseBySeverity = data.reports.reduce((acc, r) => {
    const key = r.severity || 'Low';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const maxYield = Math.max(1, ...data.yields.map((y) => Number(y.expected_yield) || 0));

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Analytics Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Disease trends, yield forecasts, profit comparison &amp; exports.</p>
        </div>
        <div className="no-print flex gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:border-[#4CAF50]"
          >
            <Download size={15} /> Export Excel (CSV)
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#2E7D32] px-4 py-2 text-xs font-bold text-white hover:bg-[#4CAF50]"
          >
            <Printer size={15} /> Export PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
            <BarChart3 size={18} className="text-[#2E7D32]" /> Yield Prediction Trends (Tons)
          </h2>
          {data.yields.length === 0 ? (
            <p className="text-sm text-gray-500">Run a yield prediction to visualize crop output bars.</p>
          ) : (
            <div className="space-y-3">
              {data.yields.slice(0, 6).map((y, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>{y.crop} ({y.area} ac)</span>
                    <span className="text-[#2E7D32]">{y.expected_yield} Tons</span>
                  </div>
                  <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2E7D32] to-[#4CAF50]"
                      style={{ width: `${Math.max(8, (Number(y.expected_yield) / maxYield) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900">Disease Severity Breakdown</h2>
          {data.reports.length === 0 ? (
            <p className="text-sm text-gray-500">Scan a crop leaf to track disease severity trends.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(diseaseBySeverity).map(([sev, count]) => (
                <div key={sev} className="rounded-2xl bg-gray-50 p-4">
                  <p className="text-xs font-semibold text-gray-500">{sev}</p>
                  <p className="text-2xl font-black text-gray-900 mt-1">{count}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
