import { createElement, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Crown, LogOut, Send, Swords, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useSocket } from '../../contexts/SocketContext.jsx';
import { queryKeys } from '../../hooks/queries.js';
import { ToastIcon } from '../ui/sonner.jsx';
import { refId } from './gameState.js';

const icon = (glyph) => createElement(ToastIcon, { icon: glyph });

/**
 * The room's live side. Once the server confirms you are a player (`isMember`), the socket joins
 * the game room (again after every reconnect). Every room event re-reads the room through the
 * query cache (no local patching) and, where it helps, says what happened in a toast:
 * joins, submits by others, leaves (forfeits in a live game), host hand-over and the start.
 * Handlers are removed by their exact references, so other listeners on the shared socket stay.
 * @param {{ roomId: string, userId: string | null, username: string, isMember: boolean }} args
 */
const useRoomSocket = ({ roomId, userId, username, isMember }) => {
  const socket = useSocket();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!socket || !isMember) return undefined;
    const joinRoom = () => socket.emit('mpJoinRoom', { roomId });
    // Emitting while disconnected would be buffered and then sent twice (here and on connect).
    if (socket.connected) joinRoom();
    socket.on('connect', joinRoom);
    return () => {
      socket.off('connect', joinRoom);
    };
  }, [socket, isMember, roomId]);

  useEffect(() => {
    if (!socket) return undefined;
    const key = queryKeys.room(roomId, userId);
    // The socket may still be in a room visited earlier: events that name a room must name this one.
    const ours = (payload) => !payload?.roomId || payload.roomId === roomId;
    const refetch = () => queryClient.invalidateQueries({ queryKey: key });
    const cached = () => /** @type {any} */ (queryClient.getQueryData(key));
    const nameOf = (id) => cached()?.players?.find((p) => refId(p.user) === id)?.user?.username ?? 'The next player';

    const onPlayerJoined = (p) => {
      if (!ours(p)) return;
      if (p?.username && p.username !== username) toast(`${p.username} joined`, { icon: icon(UserPlus) });
      refetch();
    };
    const onPlayerLeft = (p) => {
      if (!ours(p)) return;
      const before = cached();
      const live = before?.status === 'active';
      if (p?.username && p.username !== username) {
        toast(live ? `${p.username} left the battle` : `${p.username} left the room`, {
          icon: icon(LogOut),
          description: live ? 'They forfeit this game.' : undefined,
        });
      }
      const oldHost = refId(before?.owner);
      if (!live && p?.hostId && oldHost && p.hostId !== oldHost) {
        const you = p.hostId === String(userId);
        toast(you ? "You're the host now" : `${nameOf(p.hostId)} is the host now`, {
          icon: icon(Crown),
          description: you ? 'Start when everyone is in.' : undefined,
        });
      }
      refetch();
    };
    const onSolutionSubmitted = (p) => {
      if (!ours(p)) return;
      if (p?.username && p.username !== username) toast(`${p.username} submitted`, { icon: icon(Send) });
      refetch();
    };
    const onGameStarted = (p) => {
      if (!ours(p)) return;
      toast('The battle is on', { icon: icon(Swords), description: 'Round 1 is live.' });
      refetch();
    };
    const onRoomChanged = (p) => {
      if (ours(p)) refetch();
    };
    const onGameError = (p) => toast.error(p?.message || 'Game error');

    const handlers = /** @type {[string, (p: any) => void][]} */ ([
      ['playerJoined', onPlayerJoined],
      ['playerLeft', onPlayerLeft],
      ['solutionSubmitted', onSolutionSubmitted],
      ['gameStarted', onGameStarted],
      ['challengeEnded', onRoomChanged],
      ['nextChallenge', onRoomChanged],
      ['gameCompleted', onRoomChanged],
      ['gameError', onGameError],
      // Events missed while disconnected: catch up on reconnect.
      ['connect', onRoomChanged],
    ]);
    for (const [event, handler] of handlers) socket.on(event, handler);
    return () => {
      for (const [event, handler] of handlers) socket.off(event, handler);
    };
  }, [socket, roomId, userId, username, queryClient]);
};

export default useRoomSocket;
