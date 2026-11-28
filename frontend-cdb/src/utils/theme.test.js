import { describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  isTheme,
  oppositeTheme,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
} from './theme.js';

const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
};

const throwingStorage = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

describe('theme resolution', () => {
  it('an explicit choice wins over the system setting', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('follows the system setting when no choice is stored', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('flips between the two themes', () => {
    expect(oppositeTheme('dark')).toBe('light');
    expect(oppositeTheme('light')).toBe('dark');
  });

  it('only accepts light and dark as themes', () => {
    expect(isTheme('light')).toBe(true);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(false);
    expect(isTheme('blue')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });
});

describe('theme preference storage', () => {
  it('reads a stored choice and treats anything else as system', () => {
    expect(readThemePreference(memoryStorage({ [THEME_STORAGE_KEY]: 'dark' }))).toBe('dark');
    expect(readThemePreference(memoryStorage({ [THEME_STORAGE_KEY]: 'neon' }))).toBe('system');
    expect(readThemePreference(memoryStorage())).toBe('system');
    expect(readThemePreference(null)).toBe('system');
  });

  it('never throws when storage is blocked', () => {
    expect(readThemePreference(throwingStorage)).toBe('system');
    expect(() => writeThemePreference(throwingStorage, 'dark')).not.toThrow();
    expect(() => writeThemePreference(throwingStorage, 'system')).not.toThrow();
  });

  it('stores an explicit choice and clears it for system', () => {
    const storage = memoryStorage();
    writeThemePreference(storage, 'light');
    expect(storage.data.get(THEME_STORAGE_KEY)).toBe('light');
    writeThemePreference(storage, 'system');
    expect(storage.data.has(THEME_STORAGE_KEY)).toBe(false);
  });
});
