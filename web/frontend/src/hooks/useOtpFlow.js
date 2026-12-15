import { useEffect, useState } from 'react';
import { api } from '../api/client';

/**
 * Shared real-time OTP state hook handling code generation, countdown timer,
 * resend cooldown, and verification against `/api/auth`.
 */
export function useOtpFlow() {
  const [step, setStep] = useState('details');
  const [demoCode, setDemoCode] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const sendOtp = async (identifier) => {
    setError('');
    setDemoCode('');
    setStatusMessage('');
    setLoading(true);
    try {
      const clean = identifier.trim();
      const { data } = await api.post('/api/auth/send-otp', {
        identifier: clean,
        channel: clean.includes('@') ? 'email' : 'mobile',
      });
      setDemoCode(data.demoCode || '');
      setStatusMessage(data.message || '');
      setSecondsLeft(300);
      setStep('code');
      return true;
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send the verification code.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async ({ identifier, code, fullName }) => {
    setError('');
    if (!/^\d{6}$/.test(code)) {
      setError('Enter a valid 6-digit code.');
      return null;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/api/auth/verify-otp', {
        identifier: identifier.trim(),
        code: code.trim(),
        fullName: fullName?.trim(),
      });
      localStorage.setItem('agroguard_token', data.token);
      localStorage.setItem('agroguard_user', JSON.stringify(data.user));
      return data;
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed.');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    step,
    setStep,
    demoCode,
    statusMessage,
    secondsLeft,
    loading,
    error,
    setError,
    sendOtp,
    verifyOtp,
  };
}
