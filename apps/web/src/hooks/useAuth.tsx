import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, setAccessToken } from '../services/api';
import type { AuthUser, Property } from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  properties: Property[];
  activeProperty: Property | null;
  setActiveProperty: (p: Property) => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  // Used by self-signup, which already receives a fresh access token and
  // user object from the register-hotel response — avoids a redundant
  // second round trip through /auth/login right after registering.
  setSession: (accessToken: string, user: AuthUser) => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [activeProperty, setActivePropertyState] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Attempt silent refresh on load (e.g. page refresh with a valid cookie).
    (async () => {
      try {
        const res = await api.post('/auth/refresh');
        setAccessToken(res.data.accessToken);
        // /auth/refresh only ever returns a new access token, never who
        // the user is — without this call, `user` would stay null after
        // every page reload even with a perfectly valid session, and
        // AppLayout would incorrectly bounce the person back to /login.
        const meRes = await api.get<AuthUser>('/auth/me');
        setUser(meRes.data);
        await loadProperties();
      } catch {
        // Not logged in — that's fine, land on the login page.
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function loadProperties() {
    const res = await api.get<Property[]>('/properties');
    setProperties(res.data);
    if (res.data.length > 0) setActivePropertyState(res.data[0]);
  }

  async function login(email: string, password: string) {
    const res = await api.post('/auth/login', { email, password });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    await loadProperties();
    return res.data.user as AuthUser;
  }

  async function setSession(accessToken: string, sessionUser: AuthUser) {
    setAccessToken(accessToken);
    setUser(sessionUser);
    await loadProperties();
  }

  async function logout() {
    await api.post('/auth/logout');
    setAccessToken(null);
    setUser(null);
    setProperties([]);
    setActivePropertyState(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        properties,
        activeProperty,
        setActiveProperty: setActivePropertyState,
        login,
        setSession,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
