import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { BATTLE_LEAVE_COPY, logoutPlan } from '../../utils/navigationGuard.js';
import { getErrorMessage } from '../../services/errors.js';
import { useConfirm } from '../ui/confirm.jsx';

const NavigationGuardContext = createContext(null);

/**
 * Shared state for leave guards (mounted once in AppShell, inside ConfirmProvider):
 * - a one-shot bypass, so a flow that already confirmed (logout, "Leave room" button) is not
 *   asked again by useLeaveGuard;
 * - the live battle registration, so logging out mid-battle asks first and forfeits.
 */
export const NavigationGuardProvider = ({ children }) => {
  const bypassRef = useRef(false);
  const battleRef = useRef(/** @type {{ active: boolean, roomName?: string, onForfeit?: () => any } | null} */ (null));
  const { key } = useLocation();
  const { logout } = useAuth();
  const confirm = useConfirm();

  // A completed navigation uses up the bypass.
  useEffect(() => {
    bypassRef.current = false;
  }, [key]);

  const allowNextNavigation = useCallback(() => {
    bypassRef.current = true;
  }, []);

  const isBypassed = useCallback(() => bypassRef.current, []);

  const registerBattle = useCallback((battle) => {
    battleRef.current = battle;
    return () => {
      if (battleRef.current === battle) battleRef.current = null;
    };
  }, []);

  const requestLogout = useCallback(async () => {
    const battle = battleRef.current;
    if (logoutPlan(battle) === 'forfeit') {
      const ok = await confirm(BATTLE_LEAVE_COPY);
      if (!ok) return false;
      try {
        await battle.onForfeit?.();
      } catch (error) {
        toast.error('Could not leave the battle', { description: getErrorMessage(error, 'Try again in a moment.') });
        return false;
      }
    }
    bypassRef.current = true;
    logout();
    return true;
  }, [confirm, logout]);

  const value = useMemo(
    () => ({ allowNextNavigation, isBypassed, registerBattle, requestLogout }),
    [allowNextNavigation, isBypassed, registerBattle, requestLogout]
  );

  return <NavigationGuardContext.Provider value={value}>{children}</NavigationGuardContext.Provider>;
};

/** `{ allowNextNavigation, isBypassed, registerBattle, requestLogout }` (internal plumbing; prefer the hooks below). */
export const useNavigationGuard = () => {
  const context = useContext(NavigationGuardContext);
  if (!context) throw new Error('useNavigationGuard must be used within a NavigationGuardProvider (AppShell mounts it)');
  return context;
};

/**
 * Log out, asking first (and forfeiting) when a live battle is registered. Returns a function
 * that resolves to true when the user was logged out.
 */
export const useLogout = () => useNavigationGuard().requestLogout;

/**
 * The battle page calls this while a game is live and the player has not forfeited:
 * useActiveBattle(isLive, { roomName, onForfeit: () => API.post(`/multiplayer/room/${id}/leave`) }).
 * Logging out from the HUD or the palette then confirms "Leave the battle?" and awaits onForfeit.
 * Pair it with useLeaveGuard for links, the palette, back and refresh.
 * @param {boolean} active
 * @param {{ roomName?: string, onForfeit?: () => any }} options
 */
export const useActiveBattle = (active, options = {}) => {
  const { registerBattle } = useNavigationGuard();
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });
  useEffect(() => {
    if (!active) return undefined;
    return registerBattle({
      active: true,
      get roomName() {
        return optionsRef.current.roomName;
      },
      onForfeit: () => optionsRef.current.onForfeit?.(),
    });
  }, [active, registerBattle]);
};
