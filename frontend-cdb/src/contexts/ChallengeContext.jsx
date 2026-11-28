import { createContext, useCallback, useContext, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import API from '../services/api.js';
import { describeLoadError } from '../services/errors.js';
import { queryKeys, useChallengesQuery } from '../hooks/queries.js';
import { useAuth } from './AuthContext.jsx';

const ChallengeContext = createContext(null);

/**
 * The challenge list (GET /challenges, with your myStatus when signed in) from the shared query
 * cache: instant on revisits, refreshed in the background, keyed by user so a sign-in reloads it.
 */
export const ChallengeProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? user?._id ?? null;
  const queryClient = useQueryClient();
  const query = useChallengesQuery(userId);

  const challenges = useMemo(() => query.data ?? [], [query.data]);
  // Pages show this in an error card with a retry (no toast as well, so one failure is reported once).
  const loadError = query.isError && !query.data ? describeLoadError(query.error, 'Failed to load challenges') : null;
  const { refetch } = query;

  const reloadChallenges = useCallback(() => {
    refetch();
  }, [refetch]);

  /**
   * One challenge with its public test cases (cached). Resolves to the challenge, or `null` when it
   * does not exist (404 / invalid id). Any other failure rejects, so the caller can show it with a retry.
   */
  const getChallengeById = useCallback(
    (id) =>
      queryClient.fetchQuery({
        queryKey: queryKeys.challenge(id),
        queryFn: async ({ signal }) => {
          try {
            const { data } = await API.get(`/challenges/${id}`, { signal });
            return data;
          } catch (error) {
            const status = error?.response?.status;
            if (status === 404 || status === 400) return null;
            throw error;
          }
        },
        staleTime: 30_000,
      }),
    [queryClient]
  );

  const value = useMemo(
    () => ({ challenges, isLoading: query.isPending, loadError, reloadChallenges, getChallengeById }),
    [challenges, query.isPending, loadError, reloadChallenges, getChallengeById]
  );

  return <ChallengeContext.Provider value={value}>{children}</ChallengeContext.Provider>;
};

export const useChallenges = () => {
  const context = useContext(ChallengeContext);
  if (!context) {
    throw new Error('useChallenges must be used within a ChallengeProvider');
  }
  return context;
};
