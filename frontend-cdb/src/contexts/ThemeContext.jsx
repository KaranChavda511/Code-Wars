import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  oppositeTheme,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
} from '../utils/theme.js';

const ThemeContext = createContext(null);

const DARK_QUERY = '(prefers-color-scheme: dark)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const SWITCH_MS = 260;

const safeStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const mediaMatches = (query) => typeof window !== 'undefined' && Boolean(window.matchMedia?.(query).matches);

/**
 * Writes the theme onto <html> (data-theme + color-scheme are read by every token) and the
 * browser chrome colour. With `animate`, colours cross-fade for a moment unless reduced motion.
 * @param {'light' | 'dark'} theme
 * @param {boolean} animate
 */
const applyTheme = (theme, animate) => {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  if (animate && !mediaMatches(REDUCED_MOTION_QUERY)) {
    root.classList.add('theme-switching');
    window.setTimeout(() => root.classList.remove('theme-switching'), SWITCH_MS);
  }
  root.dataset.theme = theme;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && bg) meta.setAttribute('content', bg);
};

/**
 * Light / dark theme for the whole app. Follows the system setting until the user picks one,
 * then remembers that choice. index.html applies the same theme before first paint.
 */
export const ThemeProvider = ({ children }) => {
  const [preference, setPreferenceState] = useState(() => readThemePreference(safeStorage()));
  const [systemDark, setSystemDark] = useState(() => mediaMatches(DARK_QUERY));
  const theme = resolveTheme(preference, systemDark);

  // Follow the OS setting live (it only matters while the preference is 'system').
  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return;
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Layout effect: the attribute is on <html> before children's effects read tokens
  // (Monaco and ECharts themes are built from computed CSS variables).
  useLayoutEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  // Another tab changed the preference.
  useEffect(() => {
    const onStorage = () => setPreferenceState(readThemePreference(safeStorage()));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setPreference = useCallback((next) => {
    writeThemePreference(safeStorage(), next);
    setPreferenceState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(oppositeTheme(resolveTheme(readThemePreference(safeStorage()), mediaMatches(DARK_QUERY))));
  }, [setPreference]);

  const value = useMemo(
    () => ({ theme, preference, setPreference, toggleTheme }),
    [theme, preference, setPreference, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

/**
 * `{ theme: 'light' | 'dark', preference: 'light' | 'dark' | 'system', setPreference, toggleTheme }`.
 * Outside a provider (isolated tests) it reads the current <html> theme and cannot switch.
 */
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context) return context;
  const theme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return { theme, preference: 'system', setPreference: () => {}, toggleTheme: () => {} };
};
