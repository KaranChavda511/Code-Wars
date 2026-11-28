import { describe, expect, it } from 'vitest';
import { timeAgo } from './time.js';

describe('timeAgo', () => {
  const now = Date.parse('2026-11-09T12:00:00Z');

  it('describes past times in words', () => {
    expect(timeAgo('2026-11-09T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-11-09T09:00:00Z', now)).toBe('3 hours ago');
    expect(timeAgo('2026-11-08T12:00:00Z', now)).toBe('yesterday');
  });

  it('returns an empty string for bad input', () => {
    expect(timeAgo(undefined, now)).toBe('');
    expect(timeAgo('not a date', now)).toBe('');
  });
});
