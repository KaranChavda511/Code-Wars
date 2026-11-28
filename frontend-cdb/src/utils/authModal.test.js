import { describe, expect, it } from 'vitest';
import {
  HUB_LOCATION,
  authCloseAction,
  authModeOf,
  authSuccessAction,
  lastPageLocation,
  rememberPageLocation,
  resolveAuthBackground,
  scrollKeyFor,
} from './authModal.js';

const loc = (pathname, extra = {}) => ({ pathname, search: '', hash: '', key: `k-${pathname}`, state: null, ...extra });

describe('authModeOf', () => {
  it('recognises the two auth paths only', () => {
    expect(authModeOf('/login')).toBe('login');
    expect(authModeOf('/signup/')).toBe('signup');
    expect(authModeOf('/leaderboard')).toBeNull();
    expect(authModeOf(undefined)).toBeNull();
  });
});

describe('resolveAuthBackground', () => {
  const ladder = loc('/leaderboard', { search: '?view=race' });

  it('renders normal pages as themselves', () => {
    expect(resolveAuthBackground(ladder, null)).toEqual({ mode: null, background: ladder });
  });

  it('puts the modal over the last page you were on', () => {
    expect(resolveAuthBackground(loc('/login'), ladder)).toEqual({ mode: 'login', background: ladder });
  });

  it('uses an explicit background, and null means the hub (protected-route redirect)', () => {
    const challenges = loc('/challenges');
    expect(resolveAuthBackground(loc('/signup', { state: { backgroundLocation: challenges } }), ladder).background).toBe(challenges);
    expect(resolveAuthBackground(loc('/login', { state: { from: '/profile', backgroundLocation: null } }), ladder).background).toBe(HUB_LOCATION);
  });

  it('shows a direct visit over the hub', () => {
    expect(resolveAuthBackground(loc('/login'), null).background).toBe(HUB_LOCATION);
  });
});

describe('closing and finishing', () => {
  const background = loc('/leaderboard', { search: '?view=race' });

  it('goes back when there is history, otherwise replaces with the background page', () => {
    expect(authCloseAction({ historyIndex: 3, background })).toEqual({ type: 'back' });
    expect(authCloseAction({ historyIndex: 0, background })).toEqual({ type: 'replace', to: '/leaderboard?view=race' });
  });

  it('continues to the intended page after sign-in', () => {
    expect(authSuccessAction({ from: '/multiplayer', historyIndex: 2, background })).toEqual({ type: 'replace', to: '/multiplayer' });
  });

  it('ignores unsafe redirect targets and falls back to closing', () => {
    expect(authSuccessAction({ from: '//evil.example', historyIndex: 2, background })).toEqual({ type: 'back' });
    expect(authSuccessAction({ from: null, historyIndex: 0, background })).toEqual({ type: 'replace', to: '/leaderboard?view=race' });
  });
});

describe('page memory and scroll keys', () => {
  it('remembers non-auth pages only', () => {
    const page = loc('/challenges');
    rememberPageLocation(page);
    rememberPageLocation(loc('/login'));
    expect(lastPageLocation()).toBe(page);
  });

  it('gives an auth modal the scroll key of the page underneath', () => {
    const page = loc('/challenges');
    rememberPageLocation(page);
    expect(scrollKeyFor(loc('/login'))).toBe(page.key);
    expect(scrollKeyFor(loc('/leaderboard'))).toBe('k-/leaderboard');
  });
});
