import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';
import { toast } from 'sonner';
import { useConfirm } from '../components/ui/confirm.jsx';
import { useNavigationGuard } from '../components/Shared/NavigationGuard.jsx';
import { getErrorMessage } from '../services/errors.js';
import { shouldBlockNavigation } from '../utils/navigationGuard.js';

/**
 * While `when` is true, asks before the page is left:
 * - router navigation (links, the command palette, back/forward) is held by useBlocker and a
 *   confirm dialog opens; on confirm `onLeave` runs (awaited; e.g. POST /room/:id/leave), then
 *   the navigation proceeds. If onLeave throws, the user stays and sees the error.
 * - refresh / closing the tab gets the browser's own "Leave site?" prompt (beforeunload).
 * Same-path changes (search params, hash) are not blocked. Only one guard should be on at a time.
 *
 * useLeaveGuard(isLive, { title: 'Leave the battle?', description: "You forfeit this game and can't rejoin.",
 *   confirmLabel: 'Leave and forfeit', onLeave: () => API.post(`/multiplayer/room/${roomId}/leave`) })
 *
 * @param {boolean} when
 * @param {{ title: any, description?: any, confirmLabel?: string, cancelLabel?: string, tone?: 'danger' | 'default' | 'live', onLeave?: () => any }} options
 */
const useLeaveGuard = (when, options) => {
  const confirm = useConfirm();
  const { isBypassed } = useNavigationGuard();
  const whenRef = useRef(when);
  const optionsRef = useRef(options);
  const handlingRef = useRef(false);

  useEffect(() => {
    whenRef.current = when;
    optionsRef.current = options;
  });

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        shouldBlockNavigation({ when: whenRef.current, bypass: isBypassed(), currentLocation, nextLocation }),
      [isBypassed]
    )
  );

  useEffect(() => {
    if (blocker.state !== 'blocked' || handlingRef.current) return;
    handlingRef.current = true;
    const { onLeave, title, description, confirmLabel = 'Leave', cancelLabel = 'Stay', tone = 'danger' } = optionsRef.current;
    confirm({ title, description, confirmLabel, cancelLabel, tone })
      .then(async (ok) => {
        if (!ok) {
          blocker.reset();
          return;
        }
        try {
          await onLeave?.();
        } catch (error) {
          toast.error('Could not leave', { description: getErrorMessage(error, 'Try again in a moment.') });
          blocker.reset();
          return;
        }
        blocker.proceed();
      })
      .finally(() => {
        handlingRef.current = false;
      });
  }, [blocker, confirm]);

  useEffect(() => {
    if (!when) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [when]);
};

export default useLeaveGuard;
