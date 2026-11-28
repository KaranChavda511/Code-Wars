// Auth as modals (background-location pattern). /login and /signup render a modal over the page
// you were on; a direct visit shows it over the Battle hub. Pure helpers + a tiny "last page"
// store that AppShell updates and the scroll-restoration key reads.

/** Where a direct visit (or a protected-route redirect) shows the modal: the Battle hub. */
export const HUB_LOCATION = Object.freeze({ pathname: '/', search: '', hash: '', state: null, key: 'hub' });

const AUTH_PATHS = { '/login': 'login', '/signup': 'signup' };

/** 'login' | 'signup' for the auth paths, otherwise null. */
export const authModeOf = (pathname) => AUTH_PATHS[String(pathname ?? '').replace(/\/+$/, '') || '/'] ?? null;

/**
 * Which page to render under the modal, and which modal.
 * - An explicit `state.backgroundLocation` wins (null = the hub, used by protected-route redirects).
 * - Otherwise the last page shown in this tab (in-app links to /login need no special state).
 * - Otherwise (direct visit) the hub.
 * @param {{ pathname: string, state?: any }} location
 * @param {object | null | undefined} lastPage
 */
export const resolveAuthBackground = (location, lastPage) => {
  const mode = authModeOf(location.pathname);
  if (!mode) return { mode: null, background: location };
  const state = location.state;
  if (state && typeof state === 'object' && 'backgroundLocation' in state) {
    return { mode, background: state.backgroundLocation ?? HUB_LOCATION };
  }
  return { mode, background: lastPage ?? HUB_LOCATION };
};

/**
 * What closing the modal (Esc, overlay, the close button) does: go back to the page underneath
 * when this tab has history to go back to, otherwise replace with the background page.
 * @param {{ historyIndex: number, background: { pathname: string, search?: string, hash?: string } }} args
 * @returns {{ type: 'back' } | { type: 'replace', to: string }}
 */
export const authCloseAction = ({ historyIndex, background }) =>
  historyIndex > 0
    ? { type: 'back' }
    : { type: 'replace', to: `${background.pathname}${background.search ?? ''}${background.hash ?? ''}` };

/**
 * Where a successful sign-in goes: the intended page (`from`, set by protected routes) if any;
 * otherwise back to the page underneath.
 * @param {{ from?: string | null, historyIndex: number, background: { pathname: string, search?: string } }} args
 * @returns {{ type: 'back' } | { type: 'replace', to: string }}
 */
export const authSuccessAction = ({ from, historyIndex, background }) => {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) return { type: 'replace', to: from };
  return authCloseAction({ historyIndex, background });
};

let lastPage = null;

/** AppShell records every non-auth location it shows. */
export const rememberPageLocation = (location) => {
  if (!authModeOf(location?.pathname)) lastPage = location;
};

/** The last non-auth location shown in this tab, or null. */
export const lastPageLocation = () => lastPage;

/**
 * Scroll-restoration key: an auth modal shares its background page's key, so opening it keeps
 * the page underneath where it was (no jump to the top), and closing restores it exactly.
 * @param {{ pathname: string, key: string, state?: any }} location
 */
export const scrollKeyFor = (location) => {
  if (!authModeOf(location.pathname)) return location.key;
  const { background } = resolveAuthBackground(location, lastPage);
  return background?.key ?? location.key;
};
