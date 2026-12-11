import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Hand, FlaskConical, PackageCheck, PhoneCall, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

const GUIDELINES = [
  {
    icon: Hand,
    title: 'Wear Protective Gear & Gloves',
    desc: 'Always wear chemical-resistant gloves, goggles, and a mask before mixing or spraying crop treatments.',
    color: 'text-blue-600 bg-blue-50',
  },
  {
    icon: FlaskConical,
    title: 'Use Approved Pesticides & Exact Doses',
    desc: 'Apply only government-approved fungicides and pesticides at recommended label dilutions.',
    color: 'text-[#2E7D32] bg-green-50',
  },
  {
    icon: PackageCheck,
    title: 'Store Chemicals Safely',
    desc: 'Keep fertilizers and sprays in locked, dry, ventilated sheds away from food, water, and children.',
    color: 'text-amber-600 bg-amber-50',
  },
  {
    icon: PhoneCall,
    title: 'Emergency Farmer Helplines',
    desc: 'Kisan Call Centre: 1800-180-1551 • Medical / Poison Emergency: 108 / 112 • Disaster Helpline: 1078.',
    color: 'text-red-600 bg-red-50',
  },
];

export default function SafetyGuidelines() {
  const navigate = useNavigate();
  const { syncUser } = useApp();
  const [saving, setSaving] = useState(false);

  const handleAccept = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch('/api/profile', { safetyAccepted: true });
      if (data?.user) syncUser(data.user);
    } catch {
      // Proceed even if offline
    } finally {
      setSaving(false);
      localStorage.setItem('agroguard_safety_accepted', '1');
      const hasLocation = localStorage.getItem('agroguard_location_set') === '1';
      navigate(hasLocation ? '/dashboard' : '/location');
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAF8] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl bg-white agro-card border border-gray-100 p-6 sm:p-10 space-y-6 animate-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-green-50 text-[#2E7D32] flex items-center justify-center">
            <ShieldAlert size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Farming Safety Guidelines</h1>
            <p className="text-sm text-gray-500">Review essential field safety practices before managing treatments.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {GUIDELINES.map(({ icon: Icon, title, desc, color }) => (
            <div key={title} className="rounded-2xl border border-gray-100 p-4 space-y-2">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
                <Icon size={20} />
              </div>
              <h2 className="font-bold text-gray-900 text-sm">{title}</h2>
              <p className="text-xs text-gray-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>

        <button
          onClick={handleAccept}
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] transition-colors disabled:opacity-60"
        >
          <CheckCircle2 size={20} />
          {saving ? 'Saving...' : 'Accept & Continue'}
        </button>
      </div>
    </main>
  );
}
