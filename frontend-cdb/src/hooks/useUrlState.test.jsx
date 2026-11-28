import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import useUrlState, { useSetUrlParams } from './useUrlState.js';
import { shouldRetry } from '../lib/queryClient.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const api = {};
const Filters = () => {
  const [q, setQ] = useUrlState('q', '');
  const [difficulty, setDifficulty] = useUrlState('difficulty', 'all', { allowed: ['all', 'Easy', 'Medium', 'Hard'] });
  const [selected, setSelected] = useUrlState('selected', '');
  const setParams = useSetUrlParams({ difficulty: 'all' });
  // Expose the latest values to the test after each render.
  useEffect(() => {
    Object.assign(api, { q, difficulty, selected, setQ, setDifficulty, setSelected, setParams });
  });
  return null;
};

const setup = (entry) => {
  const router = createMemoryRouter([{ path: '/challenges', element: <Filters /> }], { initialEntries: [entry] });
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<RouterProvider router={router} />));
  return { router, root };
};

describe('useUrlState', () => {
  let ctx;
  afterEach(() => act(() => ctx?.root.unmount()));

  it('reads typed values from a deep link (refresh-safe) and rejects unknown ones', () => {
    ctx = setup('/challenges?q=two&difficulty=Hard&selected=c2');
    expect(api).toMatchObject({ q: 'two', difficulty: 'Hard', selected: 'c2' });
    act(() => ctx.root.unmount());
    ctx = setup('/challenges?difficulty=Impossible');
    expect(api.difficulty).toBe('all');
  });

  it('filters replace the history entry; opening an item pushes one', async () => {
    ctx = setup('/challenges');
    const start = ctx.router.state.historyAction;
    await act(async () => api.setQ('sum'));
    expect(ctx.router.state.location.search).toBe('?q=sum');
    expect(ctx.router.state.historyAction).toBe('REPLACE');
    expect(start).toBe('POP');

    await act(async () => api.setSelected('c2', { history: 'push' }));
    expect(ctx.router.state.location.search).toBe('?q=sum&selected=c2');
    expect(ctx.router.state.historyAction).toBe('PUSH');

    await act(() => ctx.router.navigate(-1));
    expect(ctx.router.state.location.search).toBe('?q=sum');
  });

  it('removes a param set back to its default, and clears several at once', async () => {
    ctx = setup('/challenges?q=two&difficulty=Easy');
    await act(async () => api.setDifficulty('all'));
    expect(ctx.router.state.location.search).toBe('?q=two');
    await act(async () => api.setParams({ q: '', difficulty: 'all' }));
    expect(ctx.router.state.location.search).toBe('');
  });
});

describe('query retries', () => {
  it('does not retry client errors, retries others twice', () => {
    expect(shouldRetry(0, { response: { status: 404 } })).toBe(false);
    expect(shouldRetry(0, { response: { status: 401 } })).toBe(false);
    expect(shouldRetry(0, { response: { status: 503 } })).toBe(true);
    expect(shouldRetry(1, new Error('Network Error'))).toBe(true);
    expect(shouldRetry(2, new Error('Network Error'))).toBe(false);
  });
});
