import axios from 'axios';

const normalizeApiBaseUrl = (rawUrl) => {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return 'http://localhost:5001/api';
  }
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
};

const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

const TOKEN_STORAGE_KEY = 'sprintdesk_token';

export const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);
export const setStoredToken = (token) => {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
};
export const clearStoredToken = () => localStorage.removeItem(TOKEN_STORAGE_KEY);

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isAuthEndpoint = error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/auth/register');

    if (status === 401 && !isAuthEndpoint) {
      clearStoredToken();
      window.dispatchEvent(new CustomEvent('sprintdesk:unauthorized'));
    }

    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED'
        ? 'The API server took too long to respond (Render free tier may be waking up). Please try again in a few seconds.'
        : error.code === 'ERR_NETWORK'
        ? 'Unable to reach SprintDesk API server. Check VITE_API_URL, CORS (CLIENT_URL), and ensure the backend is online.'
        : error.message || 'An unexpected error occurred.');

    const normalizedError = new Error(message);
    normalizedError.status = status || 0;
    normalizedError.errors = error.response?.data?.errors || null;
    return Promise.reject(normalizedError);
  }
);

export default api;
