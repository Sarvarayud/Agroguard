import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CloudSun, BarChart3, ArrowRight, Sprout } from 'lucide-react';

const SLIDES = [
  {
    title: 'AI Crop Disease Detection',
    description: 'Snap or upload a photo of any crop leaf to detect diseases instantly with fertilizer, pesticide & treatment guidance.',
    icon: Camera,
    accent: 'from-[#2E7D32] to-[#4CAF50]',
    badge: '10+ Crops Supported',
  },
  {
    title: 'Weather & Yield Prediction',
    description: 'Track live hourly & 7-day weather forecasts and run RandomForest AI yield, profit, and harvest date estimates.',
    icon: CloudSun,
    accent: 'from-blue-600 to-cyan-500',
    badge: 'Live Open-Meteo + ML',
  },
  {
    title: 'Farm Monitoring & Market',
    description: 'Monitor Zone A/B/C health, receive live disaster & pest alerts, track farm expenses, and check mandi MSP prices.',
    icon: BarChart3,
    accent: 'from-amber-500 to-orange-500',
    badge: 'Complete Farm Suite',
  },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const Icon = slide.icon;

  const finish = () => {
    localStorage.setItem('agroguard_onboarded', '1');
    navigate('/login');
  };

  return (
    <main className="min-h-screen bg-[#F8FAF8] flex flex-col items-center justify-between px-6 py-8">
      <div className="w-full max-w-lg flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-[#2E7D32] text-lg">
          <Sprout size={24} /> AgroGuard AI
        </div>
        <button onClick={finish} className="text-sm font-semibold text-gray-500 hover:text-[#2E7D32]">
          Skip
        </button>
      </div>

      <div key={index} className="w-full max-w-lg bg-white agro-card border border-gray-100 p-8 sm:p-10 text-center animate-fade-up">
        <div className={`mx-auto w-28 h-28 rounded-[24px] bg-gradient-to-br ${slide.accent} flex items-center justify-center text-white shadow-xl`}>
          <Icon size={52} />
        </div>

        <span className="inline-block mt-6 rounded-full bg-green-50 px-3.5 py-1 text-xs font-bold text-[#2E7D32]">
          {slide.badge}
        </span>

        <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-gray-900">{slide.title}</h1>
        <p className="mt-3 text-gray-600 leading-relaxed">{slide.description}</p>

        <div className="mt-8 flex justify-center gap-2">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              aria-label={`Slide ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-2.5 rounded-full transition-all ${
                i === index ? 'w-8 bg-[#2E7D32]' : 'w-2.5 bg-gray-200'
              }`}
            />
          ))}
        </div>

        <div className="mt-8 flex gap-3">
          {index < SLIDES.length - 1 ? (
            <button
              onClick={() => setIndex(index + 1)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] transition-colors"
            >
              Next <ArrowRight size={18} />
            </button>
          ) : (
            <button
              onClick={finish}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] transition-colors"
            >
              Get Started <ArrowRight size={18} />
            </button>
          )}
        </div>
      </div>

      <button onClick={() => navigate('/welcome')} className="text-xs font-medium text-gray-400 hover:text-gray-600">
        Explore platform overview
      </button>
    </main>
  );
}
