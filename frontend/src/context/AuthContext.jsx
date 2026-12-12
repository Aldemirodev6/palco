import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, refreshAccessToken, setAccessToken, setOnAuthLost } from '@/lib/api.js';

const AuthContext = createContext(null);
const ANON = { status: 'anonymous', user: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null });

  // Ao abrir a app, tenta retomar a sessão pelo cookie de refresh.
  useEffect(() => {
    let alive = true;
    setOnAuthLost(() => setState(ANON));
    (async () => {
      try {
        await refreshAccessToken();
        const { data } = await api.get('/auth/me');
        if (alive) setState({ status: 'authenticated', user: data.user });
      } catch {
        if (alive) setState(ANON);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setAccessToken(data.accessToken);
    setState({ status: 'authenticated', user: data.user });
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setState(ANON);
    }
  }, []);

  const setUser = useCallback((user) => setState({ status: 'authenticated', user }), []);

  const value = useMemo(
    () => ({ ...state, login, register, logout, setUser }),
    [state, login, register, logout, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
export const hasRole = (user, ...roles) => Boolean(user && roles.includes(user.role));
export const MANAGEMENT_ROLES = ['ADMIN', 'EVENT_MANAGER'];
