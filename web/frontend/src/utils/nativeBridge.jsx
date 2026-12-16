import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const EXIT_ROOT_ROUTES = new Set(['/', '/onboarding', '/welcome', '/login', '/dashboard']);

export default function NativeAndroidBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const lastBackPressRef = useRef(0);
  const [exitToast, setExitToast] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    StatusBar.setBackgroundColor({ color: '#2E7D32' }).catch(() => {});
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    SplashScreen.hide().catch(() => {});
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handlePromise = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (!EXIT_ROOT_ROUTES.has(location.pathname)) {
        if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/dashboard', { replace: true });
        }
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapacitorApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        setExitToast(true);
        setTimeout(() => setExitToast(false), 2000);
      }
    });

    return () => {
      handlePromise.then((h) => h.remove()).catch(() => {});
    };
  }, [location.pathname, navigate]);

  if (!exitToast) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-gray-900/90 px-4 py-2 text-xs font-semibold text-white shadow-lg">
      Press back again to exit AgroGuard AI
    </div>
  );
}
