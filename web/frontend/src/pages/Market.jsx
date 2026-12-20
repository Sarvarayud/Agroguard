import { useCallback, useEffect, useState } from 'react';
import { Star, TrendingUp, TrendingDown, Store, Plus, Trash2, Search, MapPin, Sprout } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const STATES = ['Punjab', 'Tamil Nadu', 'Karnataka', 'Maharashtra', 'Kerala', 'Andhra Pradesh'];

export default function Market() {
  const { user } = useApp();
  const userState = user?.state_name || user?.region || 'Maharashtra';
  const [tab, setTab] = useState('prices');
  const [prices, setPrices] = useState([]);
  const [search, setSearch] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [listings, setListings] = useState([]);
  const [selectedState, setSelectedState] = useState('');
  const [plantation, setPlantation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ crop: '', variety: '', pricePerKg: '', quantityKg: '', location: '', description: '' });

  const activeStateQuery = selectedState === 'ALL' ? 'All' : (selectedState || userState);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [pRes, lRes, plRes] = await Promise.all([
        api.get('/api/market/prices'),
        api.get(`/api/seed-listings?state=${encodeURIComponent(activeStateQuery)}`),
        api.get(`/api/seed-listings/plantation?state=${encodeURIComponent(activeStateQuery === 'All' ? userState : activeStateQuery)}`),
      ]);
      setPrices(pRes.data.prices || []);
      setListings(lRes.data.listings || []);
      setPlantation(plRes.data || null);
    } catch (err) {
      if (!silent) setError(err.response?.data?.error || 'Could not load market data.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeStateQuery, userState]);

  const silentRefresh = useCallback(() => loadData(true), [loadData]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useAutoRefresh(silentRefresh, 5000);

  const toggleFav = async (crop) => {
    try {
      await api.post('/api/market/favorites', { crop });
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Please log in again to save favorite crops.');
    }
  };

  const handleCreateSeed = async (e) => {
    e.preventDefault();
    if (!form.crop.trim()) return;
    try {
      await api.post('/api/seed-listings', {
        crop: form.crop.trim(),
        variety: form.variety.trim(),
        pricePerKg: form.pricePerKg ? Number(form.pricePerKg) : null,
        quantityKg: form.quantityKg ? Number(form.quantityKg) : null,
        location: form.location.trim(),
        description: form.description.trim(),
      });
      setForm({ crop: '', variety: '', pricePerKg: '', quantityKg: '', location: '', description: '' });
      setShowForm(false);
      loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to publish seed listing.');
    }
  };

  const q = search.trim().toLowerCase();
  const visiblePrices = prices.filter((p) => {
    if (onlyFav && !p.isFavorite) return false;
    if (q && !p.crop.toLowerCase().includes(q) && !p.market.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Market Prices &amp; Seed Marketplace</h1>
          <p className="text-sm text-gray-500 mt-1">Live mandi rates, Government MSP, 7-day price trends &amp; verified seeds.</p>
        </div>

        <div className="flex rounded-2xl bg-white border border-gray-200 p-1">
          <button
            onClick={() => setTab('prices')}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === 'prices' ? 'bg-[#2E7D32] text-white' : 'text-gray-600'}`}
          >
            Mandi &amp; MSP Prices
          </button>
          <button
            onClick={() => setTab('seeds')}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === 'seeds' ? 'bg-[#2E7D32] text-white' : 'text-gray-600'}`}
          >
            Seed Listings
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === 'prices' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative min-w-[210px]">
                <Search size={15} className="absolute left-3.5 top-2.5 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search crop or mandi..."
                  className="rounded-2xl border border-gray-200 bg-white pl-9 pr-4 py-2 text-xs outline-none focus:border-[#4CAF50]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700 cursor-pointer">
                <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} className="h-4 w-4 accent-[#2E7D32]" />
                Show Favourite Crops only
              </label>
            </div>
            <span className="text-xs text-gray-400">Unit: INR per Quintal (100 kg)</span>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500">Loading mandi prices...</p>
          ) : visiblePrices.length === 0 ? (
            <div className="bg-white agro-card border border-gray-100 p-8 text-center text-sm text-gray-500">
              No crops matched your filter. Try clearing search or &ldquo;Show Favourite Crops only&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {visiblePrices.map((p) => {
                const minT = Math.min(...p.trend);
                const maxT = Math.max(...p.trend);
                const points = p.trend
                  .map((val, idx) => {
                    const x = (idx / (p.trend.length - 1)) * 100;
                    const y = 26 - ((val - minT) / Math.max(1, maxT - minT)) * 22;
                    return `${x},${y}`;
                  })
                  .join(' ');
                const positive = p.changePct >= 0;

                return (
                  <div key={p.crop} className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="font-extrabold text-gray-900 text-lg">{p.crop}</h2>
                        <button onClick={() => toggleFav(p.crop)} aria-label={`Favorite ${p.crop}`}>
                          <Star size={16} className={p.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />
                        </button>
                      </div>
                      <p className="text-xs text-gray-500">{p.market} ({p.distanceKm} km)</p>
                      <p className="text-xs font-semibold text-gray-600">Gov MSP: ₹{p.mspInr.toLocaleString('en-IN')}/q</p>
                    </div>

                    <div className="flex items-center gap-4">
                      <svg viewBox="0 0 100 30" className="w-24 h-8 hidden sm:block">
                        <polyline fill="none" stroke={positive ? '#2E7D32' : '#dc2626'} strokeWidth="2.5" points={points} />
                      </svg>
                      <div className="text-right">
                        <p className="text-xl font-black text-gray-900">₹{p.pricePerQuintal.toLocaleString('en-IN')}</p>
                        <p className={`inline-flex items-center gap-1 text-xs font-bold ${positive ? 'text-[#2E7D32]' : 'text-red-600'}`}>
                          {positive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                          {positive ? `+${p.changePct}%` : `${p.changePct}%`}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-600 mr-1">
                <MapPin size={14} className="text-[#2E7D32]" /> State:
              </span>
              <button
                type="button"
                onClick={() => setSelectedState('')}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedState === '' ? 'bg-[#2E7D32] text-white' : 'bg-white border border-gray-200 text-gray-700 hover:border-[#4CAF50]'
                }`}
              >
                My State ({userState})
              </button>
              <button
                type="button"
                onClick={() => setSelectedState('ALL')}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedState === 'ALL' ? 'bg-[#2E7D32] text-white' : 'bg-white border border-gray-200 text-gray-700 hover:border-[#4CAF50]'
                }`}
              >
                All States
              </button>
              {STATES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedState(st)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                    selectedState === st ? 'bg-[#2E7D32] text-white' : 'bg-white border border-gray-200 text-gray-700 hover:border-[#4CAF50]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#2E7D32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4CAF50]"
            >
              <Plus size={16} /> {showForm ? 'Cancel' : 'Post Seed Listing'}
            </button>
          </div>

          {plantation?.plantationGuide?.length > 0 && (
            <div className="bg-white agro-card border border-green-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sprout size={18} className="text-[#2E7D32]" />
                  <h2 className="font-extrabold text-gray-900 text-sm sm:text-base">
                    {plantation.state} — Recommended Plantation &amp; Crops
                  </h2>
                </div>
                <span className="rounded-full bg-green-50 px-3 py-1 text-[11px] font-bold text-[#2E7D32]">
                  Soil: {plantation.soil} • {plantation.seasons}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {plantation.plantationGuide.map((item) => (
                  <div key={item.crop} className="rounded-2xl bg-green-50/60 border border-green-100 p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-[#2E7D32] text-sm">{item.crop}</span>
                      <span className="text-[10px] font-bold text-gray-500">{item.spacing}</span>
                    </div>
                    <p className="font-semibold text-gray-800">{item.variety}</p>
                    <p className="text-gray-600">Season: {item.season}</p>
                    <p className="text-gray-500">{item.tip}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showForm && (
            <form onSubmit={handleCreateSeed} className="bg-white agro-card border border-gray-100 p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input placeholder="Crop *" value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm" />
              <input placeholder="Variety" value={form.variety} onChange={(e) => setForm({ ...form, variety: e.target.value })} className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm" />
              <input type="number" placeholder="Price / kg (INR)" value={form.pricePerKg} onChange={(e) => setForm({ ...form, pricePerKg: e.target.value })} className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm" />
              <input type="number" placeholder="Quantity (kg)" value={form.quantityKg} onChange={(e) => setForm({ ...form, quantityKg: e.target.value })} className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm" />
              <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-xl border border-gray-200 px-3.5 py-2 text-sm sm:col-span-2" />
              <button type="submit" className="sm:col-span-2 rounded-xl bg-[#2E7D32] py-2.5 text-sm font-bold text-white">Publish</button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {listings.map((item) => (
              <div key={item.id} className="bg-white agro-card border border-gray-100 p-5 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-bold uppercase text-[#2E7D32]">{item.crop}</span>
                    <h3 className="font-extrabold text-gray-900">{item.variety || `${item.crop} Seeds`}</h3>
                  </div>
                  <Store size={18} className="text-gray-400" />
                </div>
                {item.description && <p className="text-xs text-gray-600">{item.description}</p>}
                <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-100">
                  <span className="text-gray-500">{item.seller_name} • {item.location}</span>
                  <div className="flex items-center gap-3">
                    {item.price_per_kg != null && <span className="font-bold text-[#2E7D32]">₹{item.price_per_kg}/kg</span>}
                    {user?.id === item.seller_id && (
                      <button onClick={() => api.delete(`/api/seed-listings/${item.id}`).then(loadData)} className="text-red-500">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
