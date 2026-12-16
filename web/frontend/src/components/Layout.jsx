import { useEffect, useState } from 'react';
import { Outlet, Link, NavLink, Navigate, useNavigate } from 'react-router-dom';
import {
  Home,
  Sprout,
  Scan,
  CloudSun,
  TrendingUp,
  Store,
  Tractor,
  BarChart3,
  Bell,
  Landmark,
  Wallet,
  Settings,
  User,
  LogOut,
  Menu,
  X,
  Search,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  Globe,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGES } from '../i18n/translations';
import AiAssistant from './AiAssistant';

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const navigate = useNavigate();

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  const {
    user,
    syncUser,
    darkMode,
    toggleDarkMode,
    language,
    changeLanguage,
    t,
    unreadAlerts,
    searchQuery,
    setSearchQuery,
  } = useApp();

  const token = localStorage.getItem('agroguard_token');
  if (!token) return <Navigate to="/login" replace />;

  const logout = () => {
    localStorage.removeItem('agroguard_token');
    syncUser(null);
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', icon: Home, label: t('dashboard') },
    { to: '/weather', icon: CloudSun, label: t('weather') },
    { to: '/disease', icon: Scan, label: t('diseaseDetection') },
    { to: '/yield', icon: TrendingUp, label: t('yieldPrediction') },
    { to: '/market', icon: Store, label: t('market') },
    { to: '/farm', icon: Tractor, label: t('farm') },
    { to: '/analytics', icon: BarChart3, label: t('analytics') },
    { to: '/alerts', icon: Bell, label: t('alerts'), badge: unreadAlerts },
    { to: '/schemes', icon: Landmark, label: t('schemes') },
    { to: '/expenses', icon: Wallet, label: t('expenses') },
    { to: '/settings', icon: Settings, label: t('settings') },
    { to: '/profile', icon: User, label: t('profile') },
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition-colors ${
      isActive
        ? 'bg-green-50 text-[#2E7D32] font-bold'
        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
    }`;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('weather') || q.includes('rain')) navigate('/weather');
    else if (q.includes('disease') || q.includes('leaf') || q.includes('scan')) navigate('/disease');
    else if (q.includes('yield') || q.includes('profit')) navigate('/yield');
    else if (q.includes('market') || q.includes('price') || q.includes('seed')) navigate('/market');
    else if (q.includes('scheme') || q.includes('kisan')) navigate('/schemes');
    else if (q.includes('alert')) navigate('/alerts');
    else if (q.includes('expense') || q.includes('income')) navigate('/expenses');
    else if (q.includes('farm') || q.includes('zone')) navigate('/farm');
    else if (q.includes('analytic')) navigate('/analytics');
  };

  const initials = (user?.full_name || user?.fullName || 'F').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F8FAF8] lg:flex">
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 transform border-r border-gray-200 bg-white transition-all duration-200 lg:static lg:flex lg:translate-x-0 lg:flex-col ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-20' : 'w-64'}`}
      >
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <Link to="/dashboard" className="flex items-center gap-2 text-lg font-extrabold text-[#2E7D32] overflow-hidden">
            <Sprout className="shrink-0 text-[#4CAF50]" size={26} />
            {!collapsed && <span className="truncate">AgroGuard AI</span>}
          </Link>
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="hidden lg:inline-flex rounded-xl p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-1 p-3">
          {navItems.map(({ to, icon: Icon, label, badge }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              className={linkClass}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={19} className="shrink-0" />
              {!collapsed && <span className="flex-1 truncate">{label}</span>}
              {!collapsed && badge > 0 && (
                <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-gray-100 p-3">
          <button
            onClick={logout}
            title={t('logout')}
            className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-gray-600 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={19} className="shrink-0" />
            {!collapsed && <span>{t('logout')}</span>}
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-20 bg-black/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="min-w-0 flex-1 flex flex-col pb-20 lg:pb-6">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-10 agro-glass border-b border-gray-200/80 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 flex items-center gap-3">
          <button
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="rounded-xl p-2 text-gray-700 hover:bg-gray-100 lg:hidden"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-2.5 text-gray-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full rounded-2xl border border-gray-200 bg-white pl-10 pr-4 py-2 text-sm outline-none focus:border-[#4CAF50]"
            />
          </form>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs">
              <Globe size={14} className="text-[#2E7D32]" />
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="bg-transparent font-semibold text-gray-700 outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </div>

            <button
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="rounded-xl border border-gray-200 bg-white p-2 text-gray-600 hover:border-[#4CAF50]"
            >
              {darkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
            </button>

            <Link
              to="/alerts"
              aria-label="Alerts"
              className="relative rounded-xl border border-gray-200 bg-white p-2 text-gray-600 hover:border-[#4CAF50]"
            >
              <Bell size={18} />
              {unreadAlerts > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadAlerts}
                </span>
              )}
            </Link>

            <Link
              to="/profile"
              title={user?.full_name || 'Profile'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#2E7D32] to-[#4CAF50] text-sm font-bold text-white shadow-sm"
            >
              {initials}
            </Link>
          </div>
        </header>

        <main className="flex-1">
          {offline && (
            <div className="mx-4 mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800 flex items-center gap-2">
              <WifiOff size={15} /> Offline mode — showing cached screens and data until internet returns.
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-gray-200 bg-white pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] px-1 lg:hidden">
        {[
          { to: '/dashboard', icon: Home, label: 'Home' },
          { to: '/disease', icon: Scan, label: 'Detect' },
          { to: '/yield', icon: TrendingUp, label: 'Yield' },
          { to: '/alerts', icon: Bell, label: 'Alerts', badge: unreadAlerts },
          { to: '/farm', icon: Tractor, label: 'Farm' },
        ].map(({ to, icon: Icon, label, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
                isActive ? 'text-[#2E7D32]' : 'text-gray-500'
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
            {badge > 0 && (
              <span className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-red-500" />
            )}
          </NavLink>
        ))}
      </nav>

      <AiAssistant />
    </div>
  );
}
