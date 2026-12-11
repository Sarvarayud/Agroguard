import { Link } from 'react-router-dom';
import { Sprout, ShieldCheck, TrendingUp, CloudSun } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen overflow-hidden bg-[#f8faf8]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold text-brand-dark">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-green text-white"><Sprout size={23} /></span>
          AgroGuard AI
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link to="/login" className="px-3 py-2 font-semibold text-gray-600 hover:text-brand-dark">Log in</Link>
          <Link to="/register" className="rounded-full bg-brand-dark px-5 py-2.5 font-bold text-white shadow-lg shadow-green-700/10 hover:bg-brand-green">Get started</Link>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-6 pt-12 pb-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-green-200 bg-white px-4 py-2 text-sm font-bold text-brand-dark">
              <ShieldCheck size={17} /> AI-powered farm protection
            </div>
            <h1 className="max-w-3xl text-5xl font-black leading-[1.05] tracking-tight text-gray-950 sm:text-6xl">
              Healthier crops.<br /><span className="text-brand-green">Better harvests.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-gray-600">
              Detect crop diseases early, estimate yields with confidence, and make smarter decisions from one simple dashboard.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="rounded-full bg-brand-dark px-7 py-4 font-bold text-white shadow-xl shadow-green-700/15 hover:-translate-y-0.5 hover:bg-brand-green">Start farming smarter</Link>
              <Link to="/login" className="rounded-full border border-gray-200 bg-white px-7 py-4 font-bold text-gray-700 hover:border-brand-green">View dashboard</Link>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-8 rounded-full bg-green-100/60 blur-3xl" />
            <div className="relative grid gap-4 rounded-[2rem] border border-white/80 bg-white/80 p-5 shadow-2xl shadow-green-900/10 backdrop-blur sm:grid-cols-2">
              {[
                { icon: ShieldCheck, label: 'Crop health', value: '92%', color: 'text-brand-green bg-green-50' },
                { icon: TrendingUp, label: 'Expected yield', value: '4.8 tons', color: 'text-blue-600 bg-blue-50' },
                { icon: CloudSun, label: 'Weather', value: '31°C', color: 'text-orange-500 bg-orange-50' },
                { icon: Sprout, label: 'Farm zones', value: '6 active', color: 'text-purple-600 bg-purple-50' },
              ].map(({ icon: Icon, label, value, color }) => (
                <div key={label} className="rounded-2xl border border-gray-100 bg-white p-5">
                  <div className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${color}`}><Icon size={22} /></div>
                  <p className="text-sm text-gray-500">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
