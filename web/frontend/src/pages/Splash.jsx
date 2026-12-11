import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Leaf, Sprout } from 'lucide-react';

export default function Splash() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      const token = localStorage.getItem('agroguard_token');
      const onboarded = localStorage.getItem('agroguard_onboarded') === '1';
      if (token) {
        navigate('/dashboard', { replace: true });
      } else if (onboarded) {
        navigate('/login', { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#2E7D32] via-[#388E3C] to-[#4CAF50] text-white px-6 text-center">
      <div className="relative flex items-center justify-center w-28 h-28 rounded-[28px] bg-white/15 backdrop-blur-md border border-white/30 shadow-2xl">
        <Sprout size={54} className="text-white" />
        <Leaf size={26} className="absolute -top-3 -right-3 text-lime-200 animate-float-leaf" />
      </div>

      <h1 className="mt-7 text-4xl font-black tracking-tight">AgroGuard AI</h1>
      <p className="mt-2 text-green-50/90 text-base sm:text-lg max-w-md font-medium">
        Smart Farming Powered by Artificial Intelligence
      </p>

      <div className="mt-10 w-52 h-1.5 rounded-full bg-white/25 overflow-hidden">
        <div className="h-full w-2/3 rounded-full bg-white animate-pulse" />
      </div>

      <button
        onClick={() => navigate('/onboarding')}
        className="mt-8 text-xs font-semibold uppercase tracking-widest text-green-100 hover:text-white"
      >
        Tap to continue
      </button>
    </main>
  );
}
