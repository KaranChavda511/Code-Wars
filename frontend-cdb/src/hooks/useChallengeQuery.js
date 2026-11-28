import { useQuery } from '@tanstack/react-query';
import API from '../services/api.js';
import { queryKeys } from './queries.js';

/**
 * GET /challenges/:id: one challenge with its public test cases, from the shared cache (the same
 * key ChallengeContext.getChallengeById fills). Resolves to null when it does not exist (404 /
 * invalid id); other failures are errors. The browser's detail pane reads it too, so opening the
 * editor from the list is instant.
 */
export const fetchChallenge = (id) => async ({ signal }) => {
  try {
    const { data } = await API.get(`/challenges/${id}`, { signal });
    return data;
  } catch (error) {
    const status = error?.response?.status;
    if (status === 404 || status === 400) return null;
    throw error;
  }
};

/**
 * @param {string | undefined} id
 * @param {object} [options]
 */
const useChallengeQuery = (id, options = {}) =>
  useQuery({
    queryKey: queryKeys.challenge(id),
    queryFn: fetchChallenge(id),
    enabled: Boolean(id),
    staleTime: 30_000,
    // Another challenge's data must never stand in for this one.
    placeholderData: undefined,
    ...options,
  });

export default useChallengeQuery;
