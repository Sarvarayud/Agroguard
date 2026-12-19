import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { handleStandaloneRequest } from '../utils/standaloneAdapter';

const ENV_API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const STORAGE_KEY = 'agroguard_api_url';
const STANDALONE_FLAG = 'agroguard_standalone_mode';
const SERVER_DOWN_KEY = 'agroguard_server_down';

const networkAdapter = axios.getAdapter(axios.defaults.adapter);

export function getApiBaseUrl() {
  try {
    const saved = (localStorage.getItem(STORAGE_KEY) || '').trim().replace(/\/+$/, '');
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return ENV_API_URL;
}

export function setApiBaseUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem(STORAGE_KEY, clean);
    localStorage.removeItem(STANDALONE_FLAG);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
  try {
    sessionStorage.removeItem(SERVER_DOWN_KEY);
  } catch {
    // ignore
  }
  api.defaults.baseURL = getApiBaseUrl();
}

export function enableStandaloneMode() {
  localStorage.setItem(STANDALONE_FLAG, '1');
}

export function isStandaloneMode() {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    return (
      localStorage.getItem(STANDALONE_FLAG) === '1' ||
      sessionStorage.getItem(SERVER_DOWN_KEY) === '1'
    );
  } catch {
    return true;
  }
}

export const API_BASE_URL = ENV_API_URL;

export function resolveApiAsset(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const base = getApiBaseUrl();
  return base ? `${base}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

export const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 25000,
  adapter: async (config) => {
    const isNative = Capacitor.isNativePlatform();
    if (!config._skipStandalone && isNative && isStandaloneMode()) {
      return handleStandaloneRequest(config);
    }

    const reqConfig = { ...config };
    if (isNative && !config._skipStandalone) {
      let hasCustomServer = false;
      try {
        hasCustomServer = Boolean((localStorage.getItem(STORAGE_KEY) || '').trim());
      } catch {
        hasCustomServer = false;
      }
      if (!hasCustomServer) {
        reqConfig.timeout = Math.min(Number(config.timeout || 25000), 3500);
      }
    }

    try {
      return await networkAdapter(reqConfig);
    } catch (err) {
      const unreachable =
        !err.response ||
        err.code === 'ECONNABORTED' ||
        [502, 503, 504].includes(err.response?.status);
      if (isNative && !config._skipStandalone && unreachable) {
        try {
          sessionStorage.setItem(SERVER_DOWN_KEY, '1');
        } catch {
          // ignore
        }
        return handleStandaloneRequest(config);
      }
      throw err;
    }
  },
});

api.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  const token = localStorage.getItem('agroguard_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      error.friendlyMessage = 'Request timed out. Please check your internet or backend connection.';
    } else if (!error.response) {
      error.friendlyMessage = 'Cannot reach AgroGuard backend server. Verify internet or Server URL in Settings.';
    }
    if (error.response?.status === 401) {
      localStorage.removeItem('agroguard_token');
      localStorage.removeItem('agroguard_user');
      if (!['/login', '/register', '/onboarding', '/welcome'].includes(window.location.pathname)) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
