/* =====================================================================
   THEME — class-based dark mode plus the dynamic brand colour.

   The initial theme is applied SYNCHRONOUSLY, before first paint, via a
   useRef guard rather than a useEffect. Doing it in an effect gives you
   one frame of the wrong theme on every load, which reads as a flash.
   ===================================================================== */
import { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';

const ThemeContext = createContext(null);

const STORAGE_KEY = 'theme';

/* Customer Connect is single-tenant, so the brand colour is fixed to
   the Neoteric orange — the same orange-500 Nexora defaults to. It is
   still funnelled through --theme-primary and getThemeColor(), so
   pointing it at a company record later is a one-line change. */
export const BRAND = {
  primary: '#f97316',
  light: '#fb923c',
  dark: '#ea580c',
};

function readInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { /* private mode */ }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function paint(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.setProperty('--theme-primary', BRAND.primary);
  root.style.setProperty('--theme-primary-light', BRAND.light);
  root.style.setProperty('--theme-primary-dark', BRAND.dark);
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readInitialTheme);

  /* before first paint, not after */
  const painted = useRef(false);
  if (!painted.current) {
    paint(theme);
    painted.current = true;
  }

  useEffect(() => {
    paint(theme);
    try { window.localStorage.setItem(STORAGE_KEY, theme); } catch { /* private mode */ }
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);
  const getThemeColor = useCallback(() => BRAND.primary, []);
  const getThemeColorDark = useCallback(() => BRAND.dark, []);
  const getThemeColorLight = useCallback(() => BRAND.light, []);

  const value = { theme, isDark: theme === 'dark', setTheme, toggleTheme, getThemeColor, getThemeColorDark, getThemeColorLight };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
