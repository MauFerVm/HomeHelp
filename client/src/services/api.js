import axios from 'axios';
import { API_URL } from './apiConfig';

/**
 * Estado en memoria sincronizado exclusivamente desde AuthContext
 * (para que AuthContext sea el único módulo que accede a localStorage).
 */
let currentAuthToken = null;
let unauthorizedHandler = null;
let handlingUnauthorized = false;

export const setApiAuthToken = (token) => {
  currentAuthToken = token || null;
  if (token) {
    handlingUnauthorized = false;
  }
};

export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = typeof fn === 'function' ? fn : null;
};

const isLoginEndpoint = (url) =>
  typeof url === 'string' && /\/auth\/login(\?|$)/.test(url);

const notifyUnauthorized = () => {
  if (handlingUnauthorized) return;
  handlingUnauthorized = true;
  currentAuthToken = null;
  if (unauthorizedHandler) {
    unauthorizedHandler();
  }
  setTimeout(() => {
    handlingUnauthorized = false;
  }, 500);
};

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  if (currentAuthToken && config.headers && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${currentAuthToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = error?.config?.url || '';
    if (error?.response?.status === 401 && !isLoginEndpoint(reqUrl)) {
      notifyUnauthorized();
    }
    return Promise.reject(error);
  }
);

/**
 * Wrapper centralizado sobre fetch() para endpoints autenticados:
 * - Adjunta Authorization: Bearer <token> si hay sesión activa.
 * - Respeta FormData sin imponer Content-Type: application/json (no rompe Multer).
 * - Dispara el cierre de sesión centralizado ante un 401 (ignorando /auth/login).
 */
export const authFetch = async (url, options = {}) => {
  const headers = new Headers(options.headers || {});

  if (options.body instanceof FormData) {
    headers.delete('Content-Type');
  }

  if (currentAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${currentAuthToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401 && !isLoginEndpoint(String(url))) {
    notifyUnauthorized();
  }

  return response;
};

export default api;
