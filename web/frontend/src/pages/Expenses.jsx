import { useCallback, useEffect, useState } from 'react';
import { Wallet, TrendingUp, TrendingDown, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

export default function Expenses() {
  const [data, setData] = useState({ transactions: [], summary: { totalIncome: 0, totalExpenses: 0, netProfit: 0 }, cropComparison: [] });
  const [form, setForm] = useState({ type: 'expense', category: 'Fertilizer', crop: 'Tomato', amount: '', notes: '' });
  const [loading, setLoading] = useState(true);

  const loadExpenses = useCallback(async () => {
    try {
      const res = await api.get('/api/expenses');
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  useAutoRefresh(loadExpenses, 5000);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) return;
    await api.post('/api/expenses', {
      type: form.type,
      category: form.category,
      crop: form.crop,
      amount: Number(form.amount),
      notes: form.notes,
    });
    setForm({ ...form, amount: '', notes: '' });
    loadExpenses();
  };

  const handleDelete = async (id) => {
    await api.delete(`/api/expenses/${id}`);
    loadExpenses();
  };

  const maxCropVal = Math.max(1, ...data.cropComparison.map((c) => Math.max(c.income, c.expense)));

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Farm Expenses &amp; Revenue</h1>
        <p className="text-sm text-gray-500 mt-1">Track crop sales, input costs, net profit, and crop-wise ROI.</p>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500">Total Income (Sales)</p>
            <p className="text-2xl font-black text-[#2E7D32] mt-1">₹{data.summary.totalIncome.toLocaleString('en-IN')}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-green-50 text-[#2E7D32] flex items-center justify-center"><TrendingUp size={22} /></div>
        </div>

        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500">Total Expenses</p>
            <p className="text-2xl font-black text-red-600 mt-1">₹{data.summary.totalExpenses.toLocaleString('en-IN')}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center"><TrendingDown size={22} /></div>
        </div>

        <div className="bg-white agro-card border border-gray-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500">Net Profit</p>
            <p className="text-2xl font-black text-blue-600 mt-1">₹{data.summary.netProfit.toLocaleString('en-IN')}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center"><Wallet size={22} /></div>
        </div>
      </div>

      {/* Add Transaction + Crop Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAdd} className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900">Record Income or Expense</h2>
          <div className="grid grid-cols-2 gap-3">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm">
              <option value="expense">Expense</option>
              <option value="income">Income / Sale</option>
            </select>
            <input placeholder="Category (Seeds, Sale...)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm" />
            <input placeholder="Crop (e.g. Tomato)" value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Amount (₹)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm" />
          </div>
          <input placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm" />
          <button type="submit" className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E7D32] py-3 text-sm font-bold text-white hover:bg-[#4CAF50]">
            <Plus size={17} /> Add Transaction
          </button>
        </form>

        <div className="bg-white agro-card border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900">Revenue vs Expense by Crop</h2>
          <div className="space-y-4">
            {data.cropComparison.map((c) => (
              <div key={c.crop} className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-gray-800">{c.crop}</span>
                  <span className={c.profit >= 0 ? 'text-[#2E7D32]' : 'text-red-600'}>
                    Profit: ₹{c.profit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-[#4CAF50] rounded-full" style={{ width: `${(c.income / maxCropVal) * 100}%` }} />
                  </div>
                  <div className="h-2.5 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full bg-orange-400 rounded-full" style={{ width: `${(c.expense / maxCropVal) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-gray-400">Green bar = Income • Orange bar = Expense</p>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white agro-card border border-gray-100 p-6 space-y-3">
        <h2 className="text-lg font-extrabold text-gray-900">Recent Transactions</h2>
        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : (
          <div className="space-y-2">
            {data.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between rounded-2xl bg-gray-50 px-4 py-3 text-sm">
                <div>
                  <p className="font-bold text-gray-900">{tx.category} — {tx.crop}</p>
                  <p className="text-xs text-gray-400">{tx.tx_date} {tx.notes ? `• ${tx.notes}` : ''}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-extrabold ${tx.type === 'income' ? 'text-[#2E7D32]' : 'text-red-600'}`}>
                    {tx.type === 'income' ? '+' : '-'}₹{Number(tx.amount).toLocaleString('en-IN')}
                  </span>
                  <button onClick={() => handleDelete(tx.id)} className="text-gray-400 hover:text-red-600">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
