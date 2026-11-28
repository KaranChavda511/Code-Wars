// Colour theme: pure helpers shared by ThemeProvider and its tests. The same resolution runs
// before first paint in index.html (keep the storage key and logic in step with it).

export const THEME_STORAGE_KEY = 'cdb-theme';
export const THEMES = /** @type {const} */ (['light', 'dark']);

/** @typedef {'light' | 'dark'} Theme */
/** @typedef {Theme | 'system'} ThemePreference */

/**
 * True for 'light' or 'dark'.
 * @param {unknown} value
 * @returns {value is Theme}
 */
export const isTheme = (value) => value === 'light' || value === 'dark';

/**
 * The stored preference, or 'system' when nothing (or something invalid) is stored, or storage
 * is unavailable (private mode, blocked site data).
 * @param {Pick<Storage, 'getItem'> | null | undefined} storage
 * @returns {ThemePreference}
 */
export const readThemePreference = (storage) => {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : 'system';
  } catch {
    return 'system';
  }
};

/**
 * Persists an explicit choice; 'system' clears it. Never throws.
 * @param {Pick<Storage, 'setItem' | 'removeItem'> | null | undefined} storage
 * @param {ThemePreference} preference
 */
export const writeThemePreference = (storage, preference) => {
  try {
    if (isTheme(preference)) storage?.setItem(THEME_STORAGE_KEY, preference);
    else storage?.removeItem(THEME_STORAGE_KEY);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
};

/**
 * The theme to show: an explicit preference wins, otherwise the system setting.
 * @param {ThemePreference} preference
 * @param {boolean} systemPrefersDark
 * @returns {Theme}
 */
export const resolveTheme = (preference, systemPrefersDark) =>
  isTheme(preference) ? preference : systemPrefersDark ? 'dark' : 'light';

/** @param {Theme} theme @returns {Theme} */
export const oppositeTheme = (theme) => (theme === 'dark' ? 'light' : 'dark');
