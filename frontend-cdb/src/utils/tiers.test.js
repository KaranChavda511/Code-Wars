import { describe, expect, it } from 'vitest';
import { describeTier, formatToNext, tierProgress } from './tiers.js';

// Shapes as GET /users/me returns them.
const challenger = { name: 'Challenger', level: 2, min: 75, next: { name: 'Elite', min: 150 }, toNext: 5 };
const apex = { name: 'Apex', level: 4, min: 300, next: null, toNext: 0 };
const unranked = { name: 'Unranked', level: 0, min: 0, next: { name: 'Rookie', min: 1 }, toNext: 1 };

describe('formatToNext', () => {
  it('names the points still needed and the next tier', () => {
    expect(formatToNext(challenger)).toBe('5 pts to Elite');
    expect(formatToNext(unranked)).toBe('1 pt to Rookie');
  });

  it('says Top tier at the highest band and nothing without a tier', () => {
    expect(formatToNext(apex)).toBe('Top tier');
    expect(formatToNext(null)).toBe('');
  });

  it('never shows a negative distance', () => {
    expect(formatToNext({ ...challenger, toNext: -3 })).toBe('0 pts to Elite');
  });
});

describe('describeTier', () => {
  it('joins tier, rank and distance', () => {
    expect(describeTier(challenger, 17)).toBe('Challenger tier · rank 17 · 5 pts to Elite');
    expect(describeTier(apex, 1)).toBe('Apex tier · rank 1 · Top tier');
  });

  it('leaves out what is missing', () => {
    expect(describeTier(challenger, undefined)).toBe('Challenger tier · 5 pts to Elite');
    expect(describeTier(null, 4)).toBe('rank 4');
    expect(describeTier(null, null)).toBe('');
  });
});

describe('tierProgress', () => {
  it('is the share of the current band covered', () => {
    expect(tierProgress(challenger, 145)).toBeCloseTo(70 / 75);
    expect(tierProgress(challenger, 75)).toBe(0);
  });

  it('is full at the top tier and clamps out-of-band scores', () => {
    expect(tierProgress(apex, 460)).toBe(1);
    expect(tierProgress(challenger, 400)).toBe(1);
    expect(tierProgress(challenger, 10)).toBe(0);
    expect(tierProgress(null, 10)).toBe(0);
  });
});
