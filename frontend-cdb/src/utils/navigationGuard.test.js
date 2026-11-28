import { describe, expect, it } from 'vitest';
import { BATTLE_LEAVE_COPY, logoutPlan, shouldBlockNavigation } from './navigationGuard.js';

const at = (pathname) => ({ pathname });

describe('shouldBlockNavigation', () => {
  it('blocks leaving the page while the guard is on', () => {
    expect(shouldBlockNavigation({ when: true, currentLocation: at('/multiplayer/room-1'), nextLocation: at('/') })).toBe(true);
  });

  it('lets everything through while the guard is off', () => {
    expect(shouldBlockNavigation({ when: false, currentLocation: at('/multiplayer/room-1'), nextLocation: at('/') })).toBe(false);
  });

  it('does not block search-param or hash changes on the same page', () => {
    expect(shouldBlockNavigation({ when: true, currentLocation: at('/challenges'), nextLocation: at('/challenges') })).toBe(false);
  });

  it('honours a bypass from a flow that already confirmed (logout, Leave room)', () => {
    expect(shouldBlockNavigation({ when: true, bypass: true, currentLocation: at('/multiplayer/room-1'), nextLocation: at('/login') })).toBe(
      false
    );
  });
});

describe('logoutPlan', () => {
  it('asks to forfeit first only during a live battle', () => {
    expect(logoutPlan({ active: true })).toBe('forfeit');
    expect(logoutPlan({ active: false })).toBe('logout');
    expect(logoutPlan(null)).toBe('logout');
  });

  it('uses the spec copy for leaving a battle', () => {
    expect(BATTLE_LEAVE_COPY.title).toBe('Leave the battle?');
    expect(BATTLE_LEAVE_COPY.description).toBe("You forfeit this game and can't rejoin.");
    expect(BATTLE_LEAVE_COPY.tone).toBe('danger');
  });
});
