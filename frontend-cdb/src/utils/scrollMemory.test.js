import { describe, expect, it } from 'vitest';
import { readScroll, scrollStorageKey, writeScroll } from './scrollMemory.js';
import { hasOpenModal, releaseStuckScrollLock } from './scrollLock.js';

const memory = () => {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, v) };
};
const blocked = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

describe('scroll memory', () => {
  it('keys positions by history entry and container', () => {
    expect(scrollStorageKey('abc', 'challenge-list')).toBe('cdb-scroll:abc:challenge-list');
    expect(scrollStorageKey('abc', 'list')).not.toBe(scrollStorageKey('def', 'list'));
  });

  it('round-trips a position', () => {
    const s = memory();
    writeScroll(s, 'k', { top: 412.6, left: 3 });
    expect(readScroll(s, 'k')).toEqual({ top: 413, left: 3 });
    expect(readScroll(s, 'missing')).toBeNull();
  });

  it('never throws when storage is blocked', () => {
    expect(() => writeScroll(blocked, 'k', { top: 1 })).not.toThrow();
    expect(readScroll(blocked, 'k')).toBeNull();
  });
});

describe('scroll lock safety net', () => {
  it('clears a leftover lock when no modal is open', () => {
    document.body.setAttribute('data-scroll-locked', '1');
    document.body.style.overflow = 'hidden';
    document.body.style.pointerEvents = 'none';
    expect(releaseStuckScrollLock(document)).toBe(true);
    expect(document.body.hasAttribute('data-scroll-locked')).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(document.body.style.pointerEvents).toBe('');
  });

  it('leaves the lock alone while a dialog is open', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('data-state', 'open');
    document.body.appendChild(dialog);
    document.body.style.overflow = 'hidden';
    expect(hasOpenModal(document)).toBe(true);
    expect(releaseStuckScrollLock(document)).toBe(false);
    expect(document.body.style.overflow).toBe('hidden');
    dialog.remove();
    document.body.style.overflow = '';
  });
});
