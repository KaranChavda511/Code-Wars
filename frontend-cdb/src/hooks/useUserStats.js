import { useCallback } from 'react';
import { describeLoadError } from '../services/errors.js';
import { useUserStatsQuery } from './queries.js';

/**
 * GET /leaderboard/user/:id → { username, score, rank, tier, totalSolved, accuracy, recentActivity },
 * from the shared query cache (instant on revisits). `recentActivity` lists solves only
 * ({ challengeId, timestamp, attempts }).
 */
const useUserStats = (userId) => {
  const query = useUserStatsQuery(userId);
  const { refetch } = query;
  const reload = useCallback(() => {
    refetch();
  }, [refetch]);

  return {
    stats: query.data ?? null,
    error: query.isError && !query.data ? describeLoadError(query.error, 'Failed to load your stats') : null,
    isLoading: query.isPending,
    reload,
  };
};

export default useUserStats;
