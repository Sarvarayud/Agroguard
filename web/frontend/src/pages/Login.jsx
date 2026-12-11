import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, ArrowLeft, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { useOtpFlow } from '../hooks/useOtpFlow';

export default function Login() {
  const navigate = useNavigate();
  const { syncUser, refreshAlertsCount } = useApp();
  const [identifier, setIdentifier] = useState(() => localStorage.getItem('agroguard_remember_id') || '');
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotInfo, setForgotInfo] = useState('');
  const [code, setCode] = useState('');
  const otp = useOtpFlow();

  const finishAuth = (data) => {
    syncUser(data.user);
    refreshAlertsCount();
    if (!data.user?.safety_accepted && localStorage.getItem('agroguard_safety_accepted') !== '1') {
      navigate('/safety');
    } else if (localStorage.getItem('agroguard_location_set') !== '1') {
      navigate('/location');
    } else {
      navigate('/dashboard');
    }
  };

  const handleSendOtp = async (event) => {
    event.preventDefault();
    if (!identifier.trim()) return otp.setError('Enter your email or mobile number.');
    if (rememberMe) localStorage.setItem('agroguard_remember_id', identifier.trim());
    else localStorage.removeItem('agroguard_remember_id');
    await otp.sendOtp(identifier);
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    const data = await otp.verifyOtp({ identifier, code });
    if (data) finishAuth(data);
  };

  const handleSocialLogin = async (provider) => {
    try {
      const { data } = await api.post('/api/auth/social-demo', { provider });
      localStorage.setItem('agroguard_token', data.token);
      finishAuth(data);
    } catch (err) {
      otp.setError(err.response?.data?.error || 'Social sign-in failed.');
    }
  };

  const mins = String(Math.floor(otp.secondsLeft / 60)).padStart(1, '0');
  const secs = String(otp.secondsLeft % 60).padStart(2, '0');

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-[#2E7D32] to-[#4CAF50] p-10 text-white lg:flex">
        <Link to="/welcome" className="flex items-center gap-2 text-xl font-bold"><Sprout /> AgroGuard AI</Link>
        <div className="max-w-lg">
          <ShieldCheck size={52} className="mb-6 text-green-100" />
          <blockquote className="text-4xl font-bold leading-tight">Grow confidently with AI beside you.</blockquote>
          <p className="mt-4 text-green-50/90">Instant leaf disease scans, ML yield forecasts, live weather & mandi prices.</p>
        </div>
        <p className="text-sm text-green-100">Secure farmer access • Offline & mobile ready</p>
      </section>

      <section className="flex items-center justify-center bg-white px-6 py-10">
        <div className="w-full max-w-md">
          <Link to="/welcome" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-[#2E7D32]">
            <ArrowLeft size={17} /> Back to overview
          </Link>
          <h1 className="text-3xl font-extrabold text-gray-950">{otp.step === 'details' ? 'Welcome back' : 'Verify OTP'}</h1>
          <p className="mt-2 text-gray-500">
            {otp.step === 'details'
              ? 'Sign in with your mobile number or email.'
              : otp.statusMessage || `Enter the 6-digit code for ${identifier}.`}
          </p>

          {otp.step === 'details' ? (
            <form onSubmit={handleSendOtp} className="mt-7 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-bold text-gray-700">Mobile number or Email</label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="farmer@email.com or +91 9876543210"
                  className="w-full rounded-2xl border border-gray-200 px-4 py-3.5 outline-none focus:border-[#4CAF50] focus:ring-4 focus:ring-green-100"
                />
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-4 w-4 accent-[#2E7D32]" />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => setForgotInfo('AgroGuard uses passwordless OTP verification — enter your mobile/email above to receive a fresh login code.')}
                  className="font-semibold text-[#2E7D32] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>

              {forgotInfo && <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-700">{forgotInfo}</p>}
              {otp.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{otp.error}</p>}

              <button disabled={otp.loading} className="w-full rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] transition-colors disabled:opacity-60">
                {otp.loading ? 'Sending...' : 'Send 6-Digit OTP'}
              </button>

              <div className="relative py-2 text-center text-xs text-gray-400">
                <span className="bg-white px-3 relative z-10">or continue with</span>
                <div className="absolute inset-x-0 top-1/2 border-t border-gray-200" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => handleSocialLogin('google')} className="rounded-2xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 hover:border-[#4CAF50]">
                  Google Login
                </button>
                <button type="button" onClick={() => handleSocialLogin('apple')} className="rounded-2xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 hover:border-[#4CAF50]">
                  Apple Login
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-8 space-y-5">
              {otp.demoCode && (
                <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 flex items-center justify-between">
                  <span>Real-time OTP: <span className="font-bold tracking-wider">{otp.demoCode}</span></span>
                  <button
                    type="button"
                    onClick={() => setCode(otp.demoCode)}
                    className="text-xs font-bold underline text-[#2E7D32]"
                  >
                    Auto-fill
                  </button>
                </div>
              )}
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                placeholder="000000"
                className="w-full rounded-2xl border border-gray-200 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-[#4CAF50] focus:ring-4 focus:ring-green-100"
              />
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>{otp.secondsLeft > 0 ? `Expires in ${mins}:${secs}` : 'Code expired'}</span>
                <button type="button" disabled={otp.loading} onClick={() => otp.sendOtp(identifier)} className="font-semibold text-[#2E7D32] hover:underline">
                  Resend OTP
                </button>
              </div>
              {otp.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{otp.error}</p>}
              <button disabled={otp.loading} className="w-full rounded-2xl bg-[#2E7D32] py-3.5 font-bold text-white hover:bg-[#4CAF50] disabled:opacity-60">
                {otp.loading ? 'Verifying...' : 'Verify and continue'}
              </button>
              <button type="button" onClick={() => otp.setStep('details')} className="w-full text-sm font-semibold text-gray-500 hover:text-[#2E7D32]">
                Change mobile / email
              </button>
            </form>
          )}
          <p className="mt-8 text-center text-sm text-gray-500">New to AgroGuard? <Link to="/register" className="font-bold text-[#2E7D32]">Create account</Link></p>
        </div>
      </section>
    </main>
  );
}
