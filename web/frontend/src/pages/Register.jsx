import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Sprout } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOtpFlow } from '../hooks/useOtpFlow';

export default function Register() {
  const navigate = useNavigate();
  const { syncUser, refreshAlertsCount } = useApp();
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const otp = useOtpFlow();

  const handleSendOtp = async (event) => {
    event.preventDefault();
    if (!fullName.trim() || !identifier.trim()) return otp.setError('Enter your name and contact details.');
    await otp.sendOtp(identifier);
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    const data = await otp.verifyOtp({ identifier, code, fullName });
    if (data) {
      syncUser(data.user);
      refreshAlertsCount();
      navigate('/safety');
    }
  };

  const mins = String(Math.floor(otp.secondsLeft / 60)).padStart(1, '0');
  const secs = String(otp.secondsLeft % 60).padStart(2, '0');

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAF8] px-6 py-10">
      <div className="w-full max-w-md rounded-[24px] border border-gray-100 bg-white p-7 shadow-xl shadow-green-900/5 sm:p-10">
        <Link to="/welcome" className="mb-8 flex items-center gap-2 text-lg font-bold text-[#2E7D32]"><Sprout size={24} /> AgroGuard AI</Link>
        <Link to="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-[#2E7D32]"><ArrowLeft size={17} /> Back</Link>
        <h1 className="text-3xl font-extrabold text-gray-950">{otp.step === 'details' ? 'Create your account' : 'Verify your account'}</h1>
        <p className="mt-2 text-gray-500">
          {otp.step === 'details' ? 'Join smart farmers using AgroGuard AI.' : otp.statusMessage || `We sent a code to ${identifier}.`}
        </p>

        {otp.step === 'details' ? (
          <form onSubmit={handleSendOtp} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">Full name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className="w-full rounded-2xl border border-gray-200 px-4 py-3.5 outline-none focus:border-[#4CAF50] focus:ring-4 focus:ring-green-100" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">Mobile number or Email</label>
              <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="farmer@email.com" className="w-full rounded-2xl border border-gray-200 px-4 py-3.5 outline-none focus:border-[#4CAF50] focus:ring-4 focus:ring-green-100" />
            </div>
            {otp.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{otp.error}</p>}
            <button disabled={otp.loading} className="w-full rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] disabled:opacity-60">
              {otp.loading ? 'Sending...' : 'Continue'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-8 space-y-5">
            {otp.demoCode && (
              <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 flex items-center justify-between">
                <span>Real-time OTP: <span className="font-bold tracking-wider">{otp.demoCode}</span></span>
                <button type="button" onClick={() => setCode(otp.demoCode)} className="text-xs font-bold underline text-[#2E7D32]">
                  Auto-fill
                </button>
              </div>
            )}
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="000000" className="w-full rounded-2xl border border-gray-200 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-[#4CAF50] focus:ring-4 focus:ring-green-100" />
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>{otp.secondsLeft > 0 ? `Expires in ${mins}:${secs}` : 'Code expired'}</span>
              <button type="button" disabled={otp.loading} onClick={() => otp.sendOtp(identifier)} className="font-semibold text-[#2E7D32] hover:underline">
                Resend OTP
              </button>
            </div>
            {otp.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{otp.error}</p>}
            <button disabled={otp.loading} className="w-full rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] disabled:opacity-60">
              {otp.loading ? 'Creating account...' : 'Create account'}
            </button>
            <button type="button" onClick={() => otp.setStep('details')} className="w-full text-sm font-semibold text-gray-500 hover:text-[#2E7D32]">Change details</button>
          </form>
        )}
        <p className="mt-8 text-center text-sm text-gray-500">Already have an account? <Link to="/login" className="font-bold text-[#2E7D32]">Log in</Link></p>
      </div>
    </main>
  );
}
