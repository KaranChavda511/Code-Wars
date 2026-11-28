import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import useDocumentTitle from './useDocumentTitle.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const Page = ({ title }) => {
  useDocumentTitle(title);
  return null;
};

describe('useDocumentTitle', () => {
  let root;
  afterEach(() => act(() => root?.unmount()));

  it('sets the title, follows changes, and restores the default on unmount', () => {
    root = createRoot(document.createElement('div'));

    act(() => root.render(<Page title="Leaderboard - CDB" />));
    expect(document.title).toBe('Leaderboard - CDB');

    act(() => root.render(<Page title="Profile - CDB" />));
    expect(document.title).toBe('Profile - CDB');

    act(() => root.unmount());
    root = null;
    expect(document.title).toBe('CDB - Code Debugging Battle');
  });
});
