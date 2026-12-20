import { useCallback, useEffect, useState } from 'react';
import { Landmark, CheckCircle2, FileText, Calendar } from 'lucide-react';
import { api } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

export default function Schemes() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadSchemes = useCallback(async () => {
    try {
      const { data } = await api.get('/api/schemes');
      setSchemes(data.schemes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchemes();
  }, [loadSchemes]);

  useAutoRefresh(loadSchemes, 5000);

  const handleApply = async (id) => {
    await api.post(`/api/schemes/${id}/apply`);
    loadSchemes();
  };

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Government Schemes &amp; Subsidies</h1>
        <p className="text-sm text-gray-500 mt-1">Check eligibility, required documents, deadlines, and submit applications.</p>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading schemes...</p>
      ) : (
        <div className="space-y-4">
          {schemes.map((s) => (
            <div key={s.id} className="bg-white agro-card border border-gray-100 p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="rounded-full bg-green-50 px-3 py-1 text-[11px] font-bold text-[#2E7D32]">{s.category}</span>
                  <h2 className="text-lg font-extrabold text-gray-900 mt-2 flex items-center gap-2">
                    <Landmark size={19} className="text-[#2E7D32]" /> {s.name}
                  </h2>
                  <p className="text-sm font-semibold text-blue-700 mt-1">{s.benefit}</p>
                </div>

                {s.application ? (
                  <span className="inline-flex items-center gap-1.5 rounded-2xl bg-green-100 px-4 py-2 text-xs font-bold text-[#2E7D32]">
                    <CheckCircle2 size={15} /> Applied ({s.application.status})
                  </span>
                ) : (
                  <button
                    onClick={() => handleApply(s.id)}
                    className="rounded-2xl bg-[#2E7D32] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#4CAF50]"
                  >
                    Apply Now
                  </button>
                )}
              </div>

              <p className="text-xs text-gray-600"><strong>Eligibility:</strong> {s.eligibility}</p>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-gray-100 text-xs text-gray-500">
                <div className="flex items-center gap-2 flex-wrap">
                  <FileText size={14} className="text-gray-400" />
                  <span>Documents: {s.documents.join(' • ')}</span>
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-orange-600">
                  <Calendar size={14} /> Deadline: {s.deadline}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
