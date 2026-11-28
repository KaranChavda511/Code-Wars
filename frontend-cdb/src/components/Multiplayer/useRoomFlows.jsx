import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { fetchMyRooms, queryKeys } from '../../hooks/queries.js';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import { fieldErrorsFrom } from '../../utils/formErrors.js';
import { useNavigationGuard } from '../Shared/NavigationGuard.jsx';
import RoomChoiceDialog from './RoomChoiceDialog.jsx';
import { conflictFromError, planRoomAction } from './lobbyFlow.js';

/** @typedef {{ roomId: string, roomName: string, status?: string | null }} RoomRef */
/** @typedef {{ kind: 'join' | 'create' | 'quick-match', name?: string | null, roomId?: string | null }} RoomTarget */

/**
 * The lobby's room actions with the one-room rule built in. Before joining, creating or quick-
 * matching it checks /mine; if you are in another room it asks (Go to it / Leave it and continue),
 * and a 409 from the server (a race) opens the same choice. Each action resolves true once it has
 * navigated to a room. Render `dialog` once.
 *
 * const flows = useRoomFlows();
 * flows.join({ roomId, roomName });  flows.create({ roomName, challenges });  flows.quickMatch();
 */
const useRoomFlows = () => {
  const { user } = useAuth();
  const userId = user ? String(user.id ?? user._id ?? '') : null;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { allowNextNavigation } = useNavigationGuard();
  const [choice, setChoice] = useState(/** @type {{ current: RoomRef, target: RoomTarget } | null} */ (null));
  const resolverRef = useRef(/** @type {((a: 'go' | 'leave' | 'cancel') => void) | null} */ (null));
  // What is running: 'quick-match', 'create', or 'join:<roomId>'.
  const [busy, setBusy] = useState(/** @type {string | null} */ (null));
  const [fieldErrors, setFieldErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const busyRef = useRef(false);

  const ask = useCallback(
    (current, target) =>
      /** @type {Promise<'go' | 'leave' | 'cancel'>} */ (
        new Promise((resolve) => {
          resolverRef.current?.('cancel');
          resolverRef.current = resolve;
          setChoice({ current, target });
        })
      ),
    []
  );

  const answer = useCallback((a) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setChoice(null);
    resolve?.(a);
  }, []);

  const refreshRooms = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['rooms'] });
  }, [queryClient]);

  const openRoom = useCallback(
    (roomId, replace = false) => {
      allowNextNavigation();
      navigate(`/multiplayer/${roomId}`, { replace });
    },
    [allowNextNavigation, navigate]
  );

  /**
   * @param {RoomTarget} target
   * @param {() => Promise<string>} action resolves the room id to open
   * @param {{ replace?: boolean }} options
   */
  const run = useCallback(
    async (target, action, { replace = false } = {}) => {
      if (busyRef.current || !userId) return false;
      busyRef.current = true;
      setBusy(target.kind === 'join' ? `join:${target.roomId}` : target.kind);
      setFieldErrors({});
      try {
        let mine = [];
        try {
          mine = await queryClient.fetchQuery({ queryKey: queryKeys.myRooms(userId), queryFn: fetchMyRooms, staleTime: 3_000 });
        } catch {
          /* the server still enforces the rule (409) */
        }
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const plan = planRoomAction({ mine, targetRoomId: target.roomId ?? null });
          if (plan.type === 'go') {
            openRoom(plan.roomId, replace);
            return true;
          }
          if (plan.type === 'ask') {
            const a = await ask(plan.room, target);
            if (a === 'cancel') return false;
            if (a === 'go') {
              openRoom(plan.room.roomId, replace);
              return true;
            }
            try {
              await API.post(`/multiplayer/room/${plan.room.roomId}/leave`);
              queryClient.invalidateQueries({ queryKey: ['room', plan.room.roomId] });
            } catch (error) {
              if (!error?.handled) toast.error(`Could not leave ${plan.room.roomName}`, { description: getErrorMessage(error, 'Try again in a moment.') });
              return false;
            }
          }
          try {
            const roomId = await action();
            refreshRooms();
            openRoom(roomId, replace);
            return true;
          } catch (error) {
            const conflict = conflictFromError(error);
            if (conflict && attempt === 0) {
              mine = [conflict];
              continue;
            }
            if (target.kind === 'join' && getErrorMessage(error, '') === 'Already in room' && target.roomId) {
              openRoom(target.roomId, replace);
              return true;
            }
            const fields = fieldErrorsFrom(error);
            if (Object.keys(fields).length) setFieldErrors(fields);
            else if (!error?.handled) {
              const title = target.kind === 'join' ? `Could not join ${target.name || 'the room'}` : target.kind === 'create' ? 'Could not create the room' : 'Quick match failed';
              toast.error(title, { description: getErrorMessage(error, 'Try again in a moment.') });
            }
            refreshRooms();
            return false;
          }
        }
        return false;
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    },
    [userId, queryClient, ask, openRoom, refreshRooms]
  );

  /** @param {{ roomId: string, roomName?: string | null }} room @param {{ replace?: boolean }} [options] */
  const join = useCallback(
    (room, options) =>
      run(
        { kind: 'join', roomId: room.roomId, name: room.roomName ?? null },
        async () => {
          await API.post(`/multiplayer/room/${room.roomId}/join`);
          return room.roomId;
        },
        options
      ),
    [run]
  );

  /** @param {{ roomName: string, challenges: string[] }} values */
  const create = useCallback(
    (values) =>
      run({ kind: 'create', name: values.roomName }, async () => {
        const { data } = await API.post('/multiplayer/rooms', values);
        return String(data.roomId);
      }),
    [run]
  );

  /** @param {{ replace?: boolean }} [options] */
  const quickMatch = useCallback(
    (options = {}) =>
      run(
        { kind: 'quick-match' },
        async () => {
          const { data } = await API.post('/multiplayer/quick-match');
          toast(data.created ? 'New room opened' : `Joined ${data.session?.roomName ?? 'a room'}`, {
            description: data.created ? 'No open seat anywhere, so you host this one.' : undefined,
          });
          return String(data.session.roomId);
        },
        options
      ),
    [run]
  );

  const dialog = <RoomChoiceDialog choice={choice} onAnswer={answer} />;

  const clearFieldError = useCallback((key) => {
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  return { join, create, quickMatch, busy, fieldErrors, clearFieldError, dialog };
};

export default useRoomFlows;
