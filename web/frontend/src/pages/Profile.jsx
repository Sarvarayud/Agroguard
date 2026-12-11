import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Phone, Mail, MapPin, ShieldCheck, HelpCircle, LogOut, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

export default function Profile() {
  const navigate = useNavigate();
  const { user, syncUser } = useApp();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [location, setLocation] = useState(user?.location || '');
  const [soilType, setSoilType] = useState(user?.soil_type || 'Loamy');
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    const { data } = await api.patch('/api/profile', { fullName, location, soilType });
    if (data?.user) syncUser(data.user);
    setSavedMsg('Profile updated!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const logout = () => {
    localStorage.removeItem('agroguard_token');
    syncUser(null);
    navigate('/login');
  };

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6 animate-fade-up">
      <div className="bg-white agro-card border border-gray-100 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#2E7D32] to-[#4CAF50] text-white text-2xl font-black flex items-center justify-center">
            {(user?.full_name || 'F').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">{user?.full_name || 'Farmer'}</h1>
            <p className="text-xs text-gray-500 mt-1 flex flex-wrap gap-3">
              {user?.email && <span className="inline-flex items-center gap-1"><Mail size={13} /> {user.email}</span>}
              {user?.mobile && <span className="inline-flex items-center gap-1"><Phone size={13} /> {user.mobile}</span>}
              <span className="inline-flex items-center gap-1"><MapPin size={13} /> {user?.region || 'Maharashtra'}</span>
            </p>
          </div>
        </div>
        <button onClick={logout} className="inline-flex items-center gap-2 rounded-2xl bg-red-50 px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-100">
          <LogOut size={15} /> Logout
        </button>
      </div>

      <form onSubmit={handleSave} className="bg-white agro-card border border-gray-100 p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
          <User size={18} className="text-[#2E7D32]" /> Farm &amp; Personal Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Full Name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Village / District</label>
            <input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1">Primary Soil Type</label>
            <select value={soilType} onChange={(e) => setSoilType(e.target.value)} className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm">
              <option>Loamy</option>
              <option>Black</option>
              <option>Red</option>
              <option>Clay</option>
              <option>Sandy</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          {savedMsg ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E7D32]"><CheckCircle2 size={15} /> {savedMsg}</span>
          ) : <span />}
          <button type="submit" className="rounded-2xl bg-[#2E7D32] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#4CAF50]">
            Save Profile
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white agro-card border border-gray-100 p-5 space-y-1.5">
          <p className="font-bold text-gray-900 text-sm flex items-center gap-2"><ShieldCheck size={16} className="text-[#2E7D32]" /> Privacy &amp; Data</p>
          <p className="text-xs text-gray-500">Farm records and leaf scans stay private to your account inside SQLite storage.</p>
        </div>
        <div className="bg-white agro-card border border-gray-100 p-5 space-y-1.5">
          <p className="font-bold text-gray-900 text-sm flex items-center gap-2"><HelpCircle size={16} className="text-blue-600" /> Farmer Support</p>
          <p className="text-xs text-gray-500">Kisan Call Centre: 1800-180-1551 (Toll-Free) • Use AI Assistant for instant advice.</p>
        </div>
      </div>
    </div>
  );
}
