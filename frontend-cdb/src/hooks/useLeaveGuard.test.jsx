import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../lib/queryClient.js';
import { AuthProvider } from '../contexts/AuthContext.jsx';
import { ConfirmProvider } from '../components/ui/confirm.jsx';
import { NavigationGuardProvider } from '../components/Shared/NavigationGuard.jsx';
import useLeaveGuard from './useLeaveGuard.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const Shell = () => (
  <AuthProvider>
    <ConfirmProvider>
      <NavigationGuardProvider>
        <Outlet />
      </NavigationGuardProvider>
    </ConfirmProvider>
  </AuthProvider>
);

const Battle = ({ onLeave }) => {
  useLeaveGuard(true, {
    title: 'Leave the battle?',
    description: "You forfeit this game and can't rejoin.",
    confirmLabel: 'Leave and forfeit',
    onLeave,
  });
  return <p>Battle page</p>;
};

const setup = (onLeave) => {
  const router = createMemoryRouter(
    [
      {
        element: <Shell />,
        children: [
          { path: '/battle', element: <Battle onLeave={onLeave} /> },
          { path: '/', element: <p>Hub</p> },
        ],
      },
    ],
    { initialEntries: ['/battle'] }
  );
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() =>
    root.render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    )
  );
  return { router, root, container };
};

const flush = () => act(async () => {
  await new Promise((r) => setTimeout(r, 0));
});

const button = (label) => [...document.querySelectorAll('button')].find((b) => b.textContent === label);

describe('useLeaveGuard', () => {
  let ctx;
  afterEach(() => {
    act(() => ctx?.root.unmount());
    ctx?.container.remove();
    document.body.innerHTML = '';
  });

  it('holds navigation for a confirm; Stay keeps the page, Leave runs onLeave then navigates', async () => {
    const onLeave = vi.fn().mockResolvedValue(undefined);
    ctx = setup(onLeave);

    await act(() => ctx.router.navigate('/'));
    await flush();
    expect(document.body.textContent).toContain('Leave the battle?');
    expect(ctx.router.state.location.pathname).toBe('/battle');

    act(() => button('Stay').click());
    await flush();
    expect(ctx.router.state.location.pathname).toBe('/battle');
    expect(onLeave).not.toHaveBeenCalled();

    await act(() => ctx.router.navigate('/'));
    await flush();
    act(() => button('Leave and forfeit').click());
    await flush();
    await flush();
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(ctx.router.state.location.pathname).toBe('/');
    expect(document.body.textContent).toContain('Hub');
  });

  it('does not block a search-param change on the same page', async () => {
    ctx = setup(vi.fn());
    await act(() => ctx.router.navigate('/battle?tab=console'));
    await flush();
    expect(ctx.router.state.location.search).toBe('?tab=console');
    expect(document.body.textContent).not.toContain('Leave the battle?');
  });

  it('stays on the page when onLeave fails', async () => {
    const onLeave = vi.fn().mockRejectedValue(new Error('Network down'));
    ctx = setup(onLeave);
    await act(() => ctx.router.navigate('/'));
    await flush();
    act(() => button('Leave and forfeit').click());
    await flush();
    await flush();
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(ctx.router.state.location.pathname).toBe('/battle');
  });
});
