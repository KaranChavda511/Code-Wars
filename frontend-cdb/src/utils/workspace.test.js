import { describe, expect, it } from 'vitest';
import {
  attemptSeries,
  computeResultDelta,
  describeVerdict,
  examplesState,
  hintConfirm,
  readRevealedHints,
  skipConfirm,
  skipDisabledReason,
  submitLockReason,
  summarizeAttempts,
  validateCode,
  writeRevealedHint,
} from './workspace.js';

const memoryStorage = () => {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
};

describe('validateCode', () => {
  it('needs 1 to 50,000 characters', () => {
    expect(validateCode('')).toBe('Write some code first');
    expect(validateCode('   \n')).toBe('Write some code first');
    expect(validateCode('return 1')).toBe('');
    expect(validateCode('x'.repeat(50_001))).toBe('50,001 characters, the limit is 50,000');
  });
});

describe('submitLockReason', () => {
  const base = { signedIn: true, hasExamples: true, passedCode: 'a', code: 'a' };
  it('unlocks once the exact code passed the examples', () => {
    expect(submitLockReason(base)).toBe('');
  });
  it('locks until the examples pass, and again after an edit', () => {
    expect(submitLockReason({ ...base, passedCode: null })).toBe('Pass the examples with Run to unlock Submit');
    expect(submitLockReason({ ...base, code: 'b' })).toBe('Code changed since the last run. Run it again');
  });
  it('puts a caller reason and invalid code first; no gate without examples or signed out', () => {
    expect(submitLockReason({ ...base, external: 'You already submitted this round' })).toBe('You already submitted this round');
    expect(submitLockReason({ ...base, codeError: 'Write some code first' })).toBe('Write some code first');
    expect(submitLockReason({ ...base, hasExamples: false, passedCode: null })).toBe('');
    expect(submitLockReason({ ...base, signedIn: false, passedCode: null })).toBe('');
  });
});

describe('examplesState', () => {
  it('describes the last run against the current code', () => {
    expect(examplesState({ lastRun: null, code: 'a' }).label).toBe('Not run yet');
    expect(examplesState({ lastRun: { success: true, code: 'a' }, code: 'a' })).toMatchObject({ tone: 'ok', label: 'All examples pass' });
    expect(examplesState({ lastRun: { success: true, code: 'a' }, code: 'b' }).label).toBe('Edited since run');
    expect(examplesState({ lastRun: { success: false, passedCount: 1, totalTests: 3, code: 'a' }, code: 'a' })).toMatchObject({ tone: 'bad', label: '1 of 3 examples pass' });
  });
});

describe('describeVerdict', () => {
  it('covers awarded, already solved, own challenge and failures', () => {
    expect(describeVerdict({ source: 'submit', success: true, awarded: 20 })).toMatchObject({ title: 'Accepted', text: '+20 pts, first solve' });
    expect(describeVerdict({ source: 'submit', success: true, awarded: 0, alreadySolved: true }).text).toBe('Solved before: no new points');
    expect(describeVerdict({ source: 'submit', success: true, awarded: 0, ownChallenge: true }).text).toBe('Your own challenge: no points');
    expect(describeVerdict({ source: 'submit', success: false, passedCount: 2, totalTests: 4 })).toMatchObject({ tone: 'danger', title: 'Not accepted' });
    expect(describeVerdict({ source: 'run', success: false, passedCount: 0, totalTests: 0, error: 'SyntaxError' })).toMatchObject({ title: 'Could not run', text: 'SyntaxError' });
    expect(describeVerdict(null)).toBeNull();
  });
});

describe('computeResultDelta', () => {
  const before = { score: 125, rank: 9, tier: { name: 'Challenger', level: 2 } };
  it('reads score, rank and tier change from the refreshed user', () => {
    const d = computeResultDelta(before, { score: 155, rank: 6, tier: { name: 'Elite', level: 3 } }, 30);
    expect(d).toEqual({
      awarded: 30,
      score: { from: 125, to: 155, change: 30 },
      rank: { from: 9, to: 6, up: 3 },
      tier: { from: 'Challenger', to: 'Elite', changed: true },
    });
  });
  it('estimates the score when the refresh failed and keeps the tier', () => {
    const d = computeResultDelta(before, null, 10);
    expect(d.score).toEqual({ from: 125, to: 135, change: 10 });
    expect(d.rank).toBeNull();
    expect(d.tier).toEqual({ from: 'Challenger', to: 'Challenger', changed: false });
  });
  it('handles a first-ever solve without rank or tier', () => {
    const d = computeResultDelta({ score: 0 }, { score: 10, rank: 40, tier: { name: 'Rookie' } }, 10);
    expect(d.rank).toBeNull();
    expect(d.tier).toEqual({ from: null, to: 'Rookie', changed: false });
  });
});

describe('confirm copy', () => {
  it('shows the score change for a paid hint', () => {
    expect(hintConfirm({ index: 1, cost: 5, score: 145 })).toMatchObject({
      title: 'Reveal hint 2?',
      description: 'Costs 5 pts (score 145 → 140).',
      confirmLabel: 'Reveal for 5 pts',
    });
  });
  it('names the skips left, and why Skip is off', () => {
    expect(skipConfirm(1).description).toMatch(/^You have 1 power-up left\./);
    expect(skipDisabledReason({ signedIn: true, powerUps: 0 })).toBe('No power-ups left');
    expect(skipDisabledReason({ signedIn: false, powerUps: 3 })).toBe('Log in to use power-ups');
    expect(skipDisabledReason({ signedIn: true, powerUps: 2 })).toBe('');
  });
});

describe('revealed hint store', () => {
  it('remembers hints per user and challenge', () => {
    const s = memoryStorage();
    expect(readRevealedHints(s, 'u1', 'c1')).toEqual({});
    writeRevealedHint(s, 'u1', 'c1', 1, 'Use a map');
    expect(readRevealedHints(s, 'u1', 'c1')).toEqual({ 1: 'Use a map' });
    expect(readRevealedHints(s, 'u2', 'c1')).toEqual({});
    expect(readRevealedHints(s, null, 'c1')).toEqual({});
  });
  it('survives junk and blocked storage', () => {
    const s = memoryStorage();
    s.setItem('cdb:hints:u1:c1', '{not json');
    expect(readRevealedHints(s, 'u1', 'c1')).toEqual({});
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readRevealedHints(blocked, 'u1', 'c1')).toEqual({});
    expect(writeRevealedHint(blocked, 'u1', 'c1', 0, 'x')).toEqual({ 0: 'x' });
  });
});

describe('attempt history', () => {
  const mine = [
    { at: '2026-11-02T10:00:00Z', isCorrect: true, runtime: 3.14159, passed: 4, total: 4 },
    { at: '2026-11-01T10:00:00Z', isCorrect: false, runtime: null, passed: 1, total: 4 },
  ];
  it('orders oldest first and numbers the attempts', () => {
    expect(attemptSeries(mine)).toEqual([
      { n: 1, at: '2026-11-01T10:00:00Z', accepted: false, runtime: null, passed: 1, total: 4 },
      { n: 2, at: '2026-11-02T10:00:00Z', accepted: true, runtime: 3.1, passed: 4, total: 4 },
    ]);
    expect(attemptSeries(undefined)).toEqual([]);
  });
  it('summarises totals and the first accept', () => {
    expect(summarizeAttempts(mine)).toEqual({ total: 2, accepted: 1, firstAccepted: 2 });
  });
});
