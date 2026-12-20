import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle, History, Calendar, IndianRupee } from 'lucide-react';
import { api } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const CROPS = [
  'Tomato',
  'Rice',
  'Potato',
  'Cotton',
  'Wheat',
  'Corn',
  'Banana',
  'Mango',
  'Chilli',
  'Sugarcane',
];

export default function YieldPrediction() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({
    crop: 'Tomato',
    area: 2.5,
    soil: 'Loamy',
    irrigation: 'Drip',
    fertilizer: 'Moderate',
    season: 'Kharif',
    rainfallMm: '650',
    temperatureC: '26',
  });

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/api/yield/history');
      setHistory((data?.predictions || []).slice(0, 5));
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useAutoRefresh(loadHistory, 5000);

  const updateField = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const area = Number(form.area);
    if (!area || area <= 0) {
      setError('Enter a positive land size in acres.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/api/yield/estimate', {
        crop: form.crop,
        area,
        soil: form.soil,
        irrigation: form.irrigation,
        fertilizer: form.fertilizer,
        season: form.season,
        rainfallMm: form.rainfallMm ? Number(form.rainfallMm) : 650,
        temperatureC: form.temperatureC ? Number(form.temperatureC) : 26,
      });
      setResult(data);
      loadHistory();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not predict yield.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-8 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">AI Crop Yield &amp; Profit Prediction</h1>
        <p className="text-gray-500 mt-1 text-sm">
          Powered by our trained Scikit-learn RandomForestRegressor across 10 major crops.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <form noValidate onSubmit={handleSubmit} className="bg-white agro-card p-6 sm:p-8 border border-gray-100 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Crop</label>
              <select
                name="crop"
                value={form.crop}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              >
                {CROPS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Land Size (Acres)</label>
              <input
                name="area"
                type="number"
                min="0.1"
                step="0.1"
                value={form.area}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Soil Type</label>
              <select
                name="soil"
                value={form.soil}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              >
                <option>Loamy</option>
                <option>Black</option>
                <option>Clay</option>
                <option>Red</option>
                <option>Sandy</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Season</label>
              <select
                name="season"
                value={form.season}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              >
                <option>Kharif</option>
                <option>Rabi</option>
                <option>Zaid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Rainfall (mm)</label>
              <input
                name="rainfallMm"
                type="number"
                min="0"
                value={form.rainfallMm}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Temperature (°C)</label>
              <input
                name="temperatureC"
                type="number"
                value={form.temperatureC}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Irrigation</label>
              <select
                name="irrigation"
                value={form.irrigation}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              >
                <option>Drip</option>
                <option>Sprinkler</option>
                <option>Canal</option>
                <option>Rainfed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Fertilizer Level</label>
              <select
                name="fertilizer"
                value={form.fertilizer}
                onChange={updateField}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-2.5 text-sm outline-none focus:border-[#4CAF50]"
              >
                <option>Low</option>
                <option>Moderate</option>
                <option>High</option>
              </select>
            </div>
          </div>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#2E7D32] text-white font-bold py-3.5 rounded-2xl hover:bg-[#4CAF50] transition-colors mt-2 disabled:opacity-50"
          >
            {loading ? 'Running ML Prediction...' : 'Predict Yield & Profit'}
          </button>
        </form>

        <div className="space-y-6">
          {result && (
            <div className="bg-white agro-card p-6 sm:p-8 border border-gray-100 space-y-5">
              <div className="text-center pb-5 border-b border-gray-100">
                <BarChart3 className="mx-auto text-blue-500 mb-2" size={38} />
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Expected Production</p>
                <p className="text-[#2E7D32] font-black text-4xl mt-1">{result.expectedYield}</p>
                <p className="text-xs text-gray-500 mt-1">{result.estimatedProduction}</p>
                {result.note && <p className="text-[11px] text-gray-400 mt-1.5">{result.note}</p>}

                <div className="grid grid-cols-2 gap-3 mt-4 text-left">
                  <div className="rounded-2xl bg-green-50 p-3">
                    <p className="text-[11px] font-bold text-[#2E7D32] flex items-center gap-1"><IndianRupee size={12} /> Expected Profit</p>
                    <p className="text-lg font-extrabold text-gray-900 mt-0.5">{result.expectedProfit || '₹42,000'}</p>
                  </div>
                  <div className="rounded-2xl bg-blue-50 p-3">
                    <p className="text-[11px] font-bold text-blue-700 flex items-center gap-1"><Calendar size={12} /> Est. Harvest Date</p>
                    <p className="text-lg font-extrabold text-gray-900 mt-0.5">{result.harvestDate || 'In ~100 days'}</p>
                  </div>
                </div>

                <div className="flex justify-center gap-3 mt-4">
                  <span className="bg-green-100 text-[#2E7D32] px-3 py-1 rounded-full text-xs font-bold">
                    Status: {result.status}
                  </span>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-xs font-bold">
                    Accuracy: {result.accuracy}%
                  </span>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-2 text-sm">
                  <CheckCircle size={17} className="text-[#4CAF50]" /> Recommendations
                </h3>
                <ul className="space-y-1.5 text-sm text-gray-600">
                  {(result.recommendations || []).map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-[#4CAF50] font-bold">✓</span> {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="bg-white agro-card p-6 border border-gray-100 space-y-3">
              <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                <History size={16} className="text-blue-500" /> Recent Yield Forecasts
              </h3>
              <div className="space-y-2">
                {history.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-2xl bg-gray-50 px-3.5 py-2.5 text-sm">
                    <div>
                      <p className="font-bold text-gray-800">{item.crop} ({item.area} {item.unit_area} • {item.season || 'Kharif'})</p>
                      <p className="text-xs text-gray-400">{item.soil} • {item.irrigation} • Harvest: {item.harvest_date || 'N/A'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#2E7D32]">{item.expected_yield} Tons</p>
                      {item.expected_profit > 0 && (
                        <p className="text-[11px] text-gray-500">₹{Number(item.expected_profit).toLocaleString('en-IN')}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
