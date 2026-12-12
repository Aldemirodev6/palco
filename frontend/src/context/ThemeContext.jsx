import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const KEY = 'palco-theme';

const resolveDark = (mode) =>
  mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem(KEY) || 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolveDark(mode));
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      /* armazenamento indisponível: o tema só dura nesta sessão */
    }
  }, [mode]);

  const toggle = useCallback(() => setMode((m) => (resolveDark(m) ? 'light' : 'dark')), []);
  const value = useMemo(() => ({ mode, setMode, toggle, isDark: resolveDark(mode) }), [mode, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
