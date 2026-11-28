// Pure decisions behind useLeaveGuard and the logout flow (tested in navigationGuard.test.js).

/**
 * Should a router navigation be held for a "leave?" confirm?
 * Only when the guard is on, nothing has allowed this navigation through, and the page actually
 * changes: a search-param or hash change on the same path (filters, ?id= selection) passes.
 * @param {{ when: boolean, bypass?: boolean, currentLocation: { pathname: string }, nextLocation: { pathname: string } }} args
 */
export const shouldBlockNavigation = ({ when, bypass = false, currentLocation, nextLocation }) =>
  Boolean(when) && !bypass && currentLocation?.pathname !== nextLocation?.pathname;

/**
 * What logging out has to do first.
 * - 'forfeit': a live battle is registered, so ask "Leave the battle?" and forfeit before logout.
 * - 'logout': nothing to protect.
 * @param {{ active?: boolean } | null | undefined} battle
 * @returns {'forfeit' | 'logout'}
 */
export const logoutPlan = (battle) => (battle?.active ? 'forfeit' : 'logout');

/** Confirm copy for leaving a live battle (spec: Flows). */
export const BATTLE_LEAVE_COPY = Object.freeze({
  title: 'Leave the battle?',
  description: "You forfeit this game and can't rejoin.",
  confirmLabel: 'Leave and forfeit',
  cancelLabel: 'Stay',
  tone: /** @type {'danger'} */ ('danger'),
});
