import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Crown, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL } from '../../config.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useRoomQuery } from '../../hooks/queries.js';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import useLeaveGuard from '../../hooks/useLeaveGuard.js';
import API from '../../services/api.js';
import { getToken } from '../../services/session.js';
import { BATTLE_LEAVE_COPY } from '../../utils/navigationGuard.js';
import { useActiveBattle } from '../Shared/NavigationGuard.jsx';
import Button from '../ui/button.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { ToastIcon } from '../ui/sonner.jsx';
import { EmptyState, ErrorState } from '../ui/states.jsx';
import BattleRoom from './BattleRoom.jsx';
import FinalStandings from './FinalStandings.jsx';
import WaitingRoom from './WaitingRoom.jsx';
import { getLastRound, getRoomView, waitingLeaveCopy } from './gameState.js';
import useRoomSocket from './useRoomSocket.js';
import './Multiplayer.css';

/** A leave that finds the room or your seat already gone has nothing left to do. */
const isAlreadyGone = (error) => {
  const status = error?.response?.status;
  return status === 404 || (status === 400 && /not in this room/i.test(String(error?.response?.data?.message ?? '')));
};

/**
 * Refresh or closing the tab during a live battle: after the browser's own "Leave site?" was
 * accepted, the forfeit is sent with keepalive so it survives the unload.
 */
const useForfeitOnUnload = (active, roomId) => {
  useEffect(() => {
    if (!active) return undefined;
    const onPageHide = () => {
      const token = getToken();
      try {
        fetch(`${API_BASE_URL}/multiplayer/room/${encodeURIComponent(roomId)}/leave`, {
          method: 'POST',
          keepalive: true,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }).catch(() => {});
      } catch {
        /* the page is going away either way */
      }
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, [active, roomId]);
};

const RoomSkeleton = () => (
  <div className="mp-room-page" aria-busy="true" aria-label="Loading the room">
    <Skeleton height={420} radius={18} />
    <Skeleton height={420} radius={18} />
  </div>
);

/**
 * /multiplayer/:roomId. Reads the room (socket events refetch it) and shows the waiting room,
 * the live battle, or the final standings. Leaving is guarded per phase (spec: Flows):
 * a live battle asks "Leave the battle?" and forfeits (links, palette, Back, logout, refresh);
 * a waiting room asks to hand over / close / leave, then frees the seat.
 * Someone who is not a player is sent to the lobby's join flow (?room=).
 */
const Room = () => {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const userId = user ? String(user.id ?? user._id ?? '') : null;
  const username = user?.username ?? '';
  const queryClient = useQueryClient();
  const roomQuery = useRoomQuery(roomId, userId);
  const room = roomQuery.data ?? null;
  const view = useMemo(() => getRoomView(room, userId), [room, userId]);
  const errorStatus = isAxiosError(roomQuery.error) ? roomQuery.error.response?.status : undefined;

  useDocumentTitle(room ? `${room.roomName} - CDB` : 'Room - CDB');
  useRoomSocket({ roomId, userId, username, isMember: Boolean(room) });

  // Once you have left, a refetch may answer 403: that must not send you back to the join flow.
  const [left, setLeft] = useState(false);
  const leave = useCallback(async () => {
    try {
      await API.post(`/multiplayer/room/${roomId}/leave`);
    } catch (error) {
      if (!isAlreadyGone(error)) throw error;
    }
    setLeft(true);
    queryClient.invalidateQueries({ queryKey: ['rooms'] });
  }, [roomId, queryClient]);
  // The left room's cached state is dropped once this page is gone (a later visit reads it fresh).
  useEffect(
    () => () => {
      if (left) queryClient.removeQueries({ queryKey: ['room', roomId] });
    },
    [left, roomId, queryClient]
  );

  const live = view?.phase === 'active';
  const waiting = view?.phase === 'waiting';
  const guardCopy = live
    ? BATTLE_LEAVE_COPY
    : waiting
      ? waitingLeaveCopy({ isHost: view.isHost, alone: view.alone, roomName: room.roomName, nextHost: view.nextHost })
      : null;
  useLeaveGuard(Boolean(guardCopy), { ...(guardCopy ?? { title: '' }), onLeave: leave });
  useActiveBattle(live, { roomName: room?.roomName, onForfeit: leave });
  useForfeitOnUnload(live, roomId);

  // A round ending (or the game) is announced from the room state, once per new result.
  const seenResults = useRef(/** @type {number | null} */ (null));
  const resultCount = room?.results?.length ?? 0;
  useEffect(() => {
    if (!room) return;
    const previous = seenResults.current;
    seenResults.current = resultCount;
    if (previous === null || resultCount <= previous) return;
    const last = getLastRound(room.results, room.players);
    if (!last) return;
    const you = last.winnerId === userId;
    const title = last.winner ? `Round ${last.round}: ${you ? 'you won' : `${last.winner} won`}` : `Round ${last.round}: no winner`;
    if (room.status === 'completed') {
      toast(title, { icon: createElement(ToastIcon, { icon: Trophy }), description: 'Battle over. Final standings are in.' });
    } else {
      toast(title, { icon: createElement(ToastIcon, { icon: Crown }), description: `Round ${last.round + 1} is live.` });
    }
  }, [room, resultCount, userId]);

  if (errorStatus === 403 && !left) return <Navigate to={`/multiplayer?room=${encodeURIComponent(roomId)}`} replace />;
  if (errorStatus === 404) {
    return (
      <div className="mp-state-page">
        <EmptyState
          icon="swords"
          title="This room is closed"
          description="It finished, or everyone left."
          action={
            <Button as={Link} to="/multiplayer" variant="primary" size="md" icon="arrowLeft">
              Back to the lobby
            </Button>
          }
        />
      </div>
    );
  }
  if (!room && roomQuery.isError) {
    return (
      <div className="mp-state-page">
        <ErrorState title="The room did not load" onRetry={() => roomQuery.refetch()} retrying={roomQuery.isFetching} />
      </div>
    );
  }
  if (!room || !view) return <RoomSkeleton />;

  if (view.phase === 'waiting') return <WaitingRoom room={room} view={view} userId={userId} />;
  if (view.phase === 'active') return <BattleRoom room={room} view={view} userId={userId} />;
  if (view.phase === 'forfeited') {
    return (
      <div className="mp-state-page">
        <EmptyState
          icon="logout"
          title="You left this battle"
          description="The game goes on without you."
          action={
            <Button as={Link} to="/multiplayer" variant="primary" size="md" icon="arrowLeft">
              Back to the lobby
            </Button>
          }
        />
      </div>
    );
  }
  return <FinalStandings room={room} userId={userId} />;
};

export default Room;
