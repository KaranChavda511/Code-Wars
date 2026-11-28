import axios from 'axios';
import { toast } from 'sonner';
import { API_BASE_URL } from '../config.js';
import { SESSION_EXPIRED_EVENT, clearToken, getToken } from './session.js';

const API = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

API.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Only cross-cutting failures are handled here; each caller reports its own errors
// through notifyError() (services/errors.js), which skips the ones marked `handled`.
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    if (error.response?.status === 401) {
      const hadSession = Boolean(getToken());
      if (hadSession) {
        clearToken();
        toast.error('Session expired', { id: 'session-expired', description: 'Log in again to continue.' });
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        error.handled = true;
      }
    } else if (!error.response) {
      toast.error("Can't reach the server", { id: 'network-error', description: 'Check your connection and try again.' });
      error.handled = true;
    }

    return Promise.reject(error);
  }
);

export default API;
