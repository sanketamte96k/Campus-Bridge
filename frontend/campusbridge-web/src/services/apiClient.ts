import axios, { AxiosError } from 'axios';

const envBaseUrl = import.meta.env.VITE_API_BASE_URL;
const baseURL = typeof envBaseUrl === 'string'
  ? envBaseUrl.trim().replace(/\/+$/, '')
  : (import.meta.env.DEV ? 'http://localhost:8080' : '');

export const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('cb_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; error?: string } | Blob>) => {
    if (!error.response) {
      return Promise.reject(new Error("Can't reach the server. Is the backend running?"));
    }

    if (error.response.status === 401) {
      localStorage.removeItem('cb_token');
      localStorage.removeItem('cb_session');

      if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname;
        if (currentPath !== '/login' && currentPath !== '/register') {
          window.location.href = '/login';
        }
      }
    }

    let message: string | undefined;
    const data = error.response.data;

    if (data instanceof Blob) {
      try {
        const text = await data.text();
        const parsed = JSON.parse(text) as { message?: string; error?: string };
        message = parsed.message || parsed.error;
      } catch {
        message = undefined;
      }
    } else if (data) {
      message = data.message || data.error;
    }

    return Promise.reject(new Error(message || 'Something went wrong. Try again.'));
  }
);

export default apiClient;
