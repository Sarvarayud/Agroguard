import { useEffect } from 'react';

/**
 * Periodically refreshes screen data while the tab/app is visible
 * and whenever focus returns, keeping Mobile APK and PC Web views synced.
 */
export function useAutoRefresh(refreshFn, intervalMs = 5000) {
  useEffect(() => {
    if (typeof refreshFn !== 'function') return;

    const handleResume = () => {
      if (document.visibilityState !== 'hidden') {
        refreshFn();
      }
    };

    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    const timer = setInterval(handleResume, intervalMs);

    return () => {
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
      clearInterval(timer);
    };
  }, [refreshFn, intervalMs]);
}
