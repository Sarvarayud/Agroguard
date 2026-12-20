import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { TRANSLATIONS } from '../i18n/translations';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('agroguard_user') || 'null'));
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('agroguard_dark') === '1');
  const [language, setLanguage] = useState(() => localStorage.getItem('agroguard_lang') || 'en');
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('agroguard_dark', darkMode ? '1' : '0');
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('agroguard_lang', language);
  }, [language]);

  const syncUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem('agroguard_user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('agroguard_user');
    }
  }, []);

  const refreshAlertsCount = useCallback(async () => {
    if (!localStorage.getItem('agroguard_token')) return;
    try {
      const { data } = await api.get('/api/alerts');
      setUnreadAlerts(data.unreadCount || 0);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  useEffect(() => {
    refreshAlertsCount();
  }, [refreshAlertsCount]);

  useAutoRefresh(refreshAlertsCount, 5000);

  const toggleDarkMode = async () => {
    const next = !darkMode;
    setDarkMode(next);
    if (localStorage.getItem('agroguard_token')) {
      api.patch('/api/profile', { darkMode: next }).catch(() => {});
    }
  };

  const changeLanguage = async (lang) => {
    setLanguage(lang);
    if (localStorage.getItem('agroguard_token')) {
      api.patch('/api/profile', { language: lang }).catch(() => {});
    }
  };

  const t = (key) => TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <AppContext.Provider
      value={{
        user,
        syncUser,
        darkMode,
        toggleDarkMode,
        language,
        changeLanguage,
        t,
        unreadAlerts,
        refreshAlertsCount,
        searchQuery,
        setSearchQuery,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
