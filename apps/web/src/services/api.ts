import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

// Access token lives in memory only (never localStorage) — refresh token is
// an httpOnly cookie the browser sends automatically. See section 50.
let accessToken: string | null = null;
export function setAccessToken(token: string | null) {
  accessToken = token;
}

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true, // send the httpOnly refresh cookie
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshInFlight: Promise<string> | null = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    // A 401 from sign-in or refresh is final. Retrying it reloads the login page forever.
    const isAuthCall = /\/auth\/(login|refresh)/.test(original?.url ?? '');
    if (error.response?.status === 401 && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        refreshInFlight ??= refreshAccessToken();
        const newToken = await refreshInFlight;
        refreshInFlight = null;
        setAccessToken(newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError) {
        setAccessToken(null);
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

async function refreshAccessToken(): Promise<string> {
  const res = await axios.post(
    `${API_BASE}/auth/refresh`,
    {},
    { withCredentials: true },
  );
  return res.data.accessToken;
}
