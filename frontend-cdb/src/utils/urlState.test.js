import { describe, expect, it } from 'vitest';
import { applySearchUpdates, readSearchParam } from './urlState.js';

describe('applySearchUpdates', () => {
  it('sets values and keeps other params', () => {
    expect(applySearchUpdates('?q=two', { difficulty: 'Easy' })).toBe('?q=two&difficulty=Easy');
  });

  it('drops empty and default values so URLs stay short', () => {
    expect(applySearchUpdates('?q=two&difficulty=Easy', { q: '', difficulty: 'all' }, { difficulty: 'all' })).toBe('');
    expect(applySearchUpdates('?selected=abc', { selected: null })).toBe('');
    expect(applySearchUpdates('?compare=a,b', { compare: [] })).toBe('');
  });

  it('writes arrays comma-separated', () => {
    expect(applySearchUpdates('', { compare: ['p1', 'p2'] })).toBe('?compare=p1%2Cp2');
  });
});

describe('readSearchParam', () => {
  it('returns the default when missing', () => {
    expect(readSearchParam('', 'q', '')).toBe('');
    expect(readSearchParam('?a=1', 'tab', 'description')).toBe('description');
  });

  it('parses by the type of the default', () => {
    expect(readSearchParam('?page=3', 'page', 1)).toBe(3);
    expect(readSearchParam('?page=x', 'page', 1)).toBe(1);
    expect(readSearchParam('?focus=1', 'focus', false)).toBe(true);
    expect(readSearchParam('?compare=p1%2Cp2', 'compare', [])).toEqual(['p1', 'p2']);
  });

  it('falls back to the default for values outside the allowed set', () => {
    const tabs = ['description', 'hints', 'submissions'];
    expect(readSearchParam('?tab=hints', 'tab', 'description', tabs)).toBe('hints');
    expect(readSearchParam('?tab=admin', 'tab', 'description', tabs)).toBe('description');
    expect(readSearchParam('?compare=p1,zz', 'compare', [], ['p1', 'p2'])).toEqual(['p1']);
  });
});
