import { Link } from 'react-router-dom';
import { Moon, Sun, Globe, Bell, ShieldAlert, MapPin, Server } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGES } from '../i18n/translations';
import { api, enableStandaloneMode, getApiBaseUrl, isLiveSyncedWebOrigin, isStandaloneMode, setApiBaseUrl } from '../api/client';
import { useState } from 'react';

export default function Settings() {
  const { darkMode, toggleDarkMode, language, changeLanguage } = useApp();
  const [pushOn, setPushOn] = useState(true);
  const [smsOn, setSmsOn] = useState(true);
  const [emailOn, setEmailOn] = useState(true);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const [serverStatus, setServerStatus] = useState('');

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Settings &amp; Accessibility</h1>
        <p className="text-sm text-gray-500 mt-1">Manage theme, language, notification channels &amp; farming region.</p>
      </div>

      <div className="bg-white agro-card border border-gray-100 divide-y divide-gray-100">
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {darkMode ? <Sun className="text-amber-500" size={20} /> : <Moon className="text-gray-600" size={20} />}
            <div>
              <p className="font-bold text-gray-900 text-sm">Appearance (Dark / Light Mode)</p>
              <p className="text-xs text-gray-500">Reduce glare during bright sunlight or night checks.</p>
            </div>
          </div>
          <button
            onClick={toggleDarkMode}
            className="rounded-2xl bg-[#2E7D32] px-4 py-2 text-xs font-bold text-white"
          >
            {darkMode ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Globe className="text-[#2E7D32]" size={20} />
            <div>
              <p className="font-bold text-gray-900 text-sm">App Language</p>
              <p className="text-xs text-gray-500">English, Tamil, Hindi, Telugu &amp; Kannada supported.</p>
            </div>
          </div>
          <select
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-gray-900 text-sm">
            <Bell className="text-orange-500" size={18} /> Notification Channels
          </div>
          {[
            { label: 'Push / Browser Alerts', val: pushOn, set: setPushOn },
            { label: 'SMS Alerts (Heavy Rain / Pest)', val: smsOn, set: setSmsOn },
            { label: 'Email Digests', val: emailOn, set: setEmailOn },
          ].map((item) => (
            <label key={item.label} className="flex items-center justify-between text-sm text-gray-700 cursor-pointer">
              <span>{item.label}</span>
              <input type="checkbox" checked={item.val} onChange={(e) => item.set(e.target.checked)} className="h-4 w-4 accent-[#2E7D32]" />
            </label>
          ))}
        </div>

        <div className="p-5 flex flex-wrap gap-3">
          <Link to="/location" className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2.5 text-xs font-bold text-gray-700 hover:border-[#4CAF50]">
            <MapPin size={15} className="text-[#2E7D32]" /> Update GPS / Farming Region
          </Link>
          <Link to="/safety" className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2.5 text-xs font-bold text-gray-700 hover:border-[#4CAF50]">
            <ShieldAlert size={15} className="text-orange-500" /> View Safety Guidelines
          </Link>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-gray-900 text-sm">
              <Server className="text-[#2E7D32]" size={18} /> Mobile Backend Server URL
            </div>
            <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2E7D32]">
              {isStandaloneMode()
                ? 'Standalone On-Device Mode'
                : isLiveSyncedWebOrigin()
                  ? 'Live PC Sync Active'
                  : 'Server Sync Active'}
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Works standalone on Android out of the box, or enter your deployed HTTPS backend URL to sync with the cloud ML server.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="url"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="https://agroguard-ai.onrender.com"
              className="flex-1 min-w-[200px] rounded-xl border border-gray-200 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                setApiBaseUrl(serverUrl);
                setServerStatus('Checking...');
                try {
                  const res = await api.get('/api/health', { _skipStandalone: true });
                  setServerStatus(res.data?.status === 'ok' ? 'Connected to backend server cleanly!' : 'Connected');
                } catch {
                  setServerStatus('Backend unreachable — using Standalone On-Device Mode.');
                }
              }}
              className="rounded-xl bg-[#2E7D32] px-4 py-2 text-xs font-bold text-white hover:bg-[#4CAF50]"
            >
              Save &amp; Test
            </button>
            <button
              type="button"
              onClick={() => {
                enableStandaloneMode();
                setServerStatus('Standalone On-Device Mode enabled.');
              }}
              className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 hover:border-[#4CAF50]"
            >
              Use Offline Mode
            </button>
          </div>
          {serverStatus && <p className="text-xs font-semibold text-[#2E7D32]">{serverStatus}</p>}
        </div>
      </div>
    </div>
  );
}
