import axios from 'axios';

const ENV_API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const STORAGE_KEY = 'agroguard_api_url';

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
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
  api.defaults.baseURL = getApiBaseUrl();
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
