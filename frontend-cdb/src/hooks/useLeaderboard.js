import { useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { describeLoadError } from '../services/errors.js';
import { useSocket } from '../contexts/SocketContext.jsx';
import { queryKeys, useLeaderboardQuery } from './queries.js';

/**
 * The global leaderboard (GET /leaderboard, best first) from the shared query cache, so a
 * revisit or Back shows it at once, kept live by the server's `leaderboardUpdate` socket event
 * (which triggers a silent refetch). `error` is why the first load failed (shown inline by the
 * caller, never also as a toast), or null; `reload` retries.
 */
const useLeaderboard = () => {
  const query = useLeaderboardQuery();
  const queryClient = useQueryClient();
  const socket = useSocket();

  useEffect(() => {
    if (!socket) return undefined;
    const onUpdate = () => queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard });
    socket.on('leaderboardUpdate', onUpdate);
    return () => {
      socket.off('leaderboardUpdate', onUpdate);
    };
  }, [socket, queryClient]);

  const { refetch } = query;
  const reload = useCallback(() => {
    refetch();
  }, [refetch]);

  return {
    rows: query.data ?? [],
    isLoading: query.isPending,
    error: query.isError && !query.data ? describeLoadError(query.error, 'Failed to load the leaderboard') : null,
    reload,
  };
};

/** 1-based rank of `userId` in leaderboard rows, or null when absent. */
export const findRank = (rows, userId) => {
  if (!userId) return null;
  const index = rows.findIndex((row) => String(row._id ?? row.id) === String(userId));
  return index === -1 ? null : index + 1;
};

export default useLeaderboard;
