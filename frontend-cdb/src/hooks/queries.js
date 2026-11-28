// Shared server data as TanStack Query hooks. Every page reads the same cache, so data fetched
// on one screen is instant on the next, and back-navigation never shows a spinner.
// Keys that depend on the viewer include the user id, so nothing leaks across accounts.
import { useQuery } from '@tanstack/react-query';
import API from '../services/api.js';

const get = (url, params = undefined) => async ({ signal }) => (await API.get(url, { params, signal })).data;

const asArray = (data) => (Array.isArray(data) ? data : []);

export const queryKeys = {
  me: ['me'],
  challenges: (userId) => ['challenges', userId ?? 'anon'],
  challenge: (id) => ['challenge', id],
  challengeStats: (id, userId) => ['challenge', id, 'stats', userId ?? 'anon'],
  recommended: (userId) => ['recommended', userId],
  leaderboard: ['leaderboard'],
  leaderboardHistory: (top) => ['leaderboard', 'history', top],
  userStats: (userId) => ['user', userId, 'stats'],
  userHistory: (userId) => ['user', userId, 'history'],
  rooms: ['rooms', 'open'],
  recentRooms: (limit) => ['rooms', 'recent', limit],
  myRooms: (userId) => ['rooms', 'mine', userId],
  room: (roomId, userId) => ['room', roomId, userId ?? 'anon'],
  platformStats: ['stats', 'platform'],
  tiers: ['tiers'],
  search: (q, userId) => ['search', q, userId ?? 'anon'],
};

/** GET /users/me (score, rank, tier, power-ups). AuthContext owns it; read the user through useAuth(). */
export const fetchMe = get('/users/me');

/** GET /challenges for the viewer (adds myStatus when signed in). Prefer useChallenges() from ChallengeContext. */
export const useChallengesQuery = (userId, options = {}) =>
  useQuery({ queryKey: queryKeys.challenges(userId), queryFn: get('/challenges'), select: asArray, ...options });

/** GET /challenges/:id/stats: attempts, acceptance, difficulty average, and your attempts. */
export const useChallengeStatsQuery = (id, userId, options = {}) =>
  useQuery({ queryKey: queryKeys.challengeStats(id, userId), queryFn: get(`/challenges/${id}/stats`), enabled: Boolean(id), ...options });

/** GET /challenges/recommended: up to 4 { challenge, reason } (signed in only). */
export const useRecommendedQuery = (userId, options = {}) =>
  useQuery({ queryKey: queryKeys.recommended(userId), queryFn: get('/challenges/recommended'), enabled: Boolean(userId), select: asArray, ...options });

/** GET /leaderboard: rows with rank, tier, solved, accuracy. */
export const useLeaderboardQuery = (options = {}) =>
  useQuery({ queryKey: queryKeys.leaderboard, queryFn: get('/leaderboard'), select: asArray, ...options });

/** GET /leaderboard/history?top=N: [{ username, points: [[date, cumulative]] }] for the race chart. */
export const useLeaderboardHistoryQuery = (top = 6, options = {}) =>
  useQuery({ queryKey: queryKeys.leaderboardHistory(top), queryFn: get('/leaderboard/history', { top }), select: asArray, ...options });

/** GET /leaderboard/user/:id: a player's stats with their tier object. */
export const useUserStatsQuery = (userId, options = {}) =>
  useQuery({ queryKey: queryKeys.userStats(userId), queryFn: get(`/leaderboard/user/${userId}`), enabled: Boolean(userId), ...options });

/** GET /leaderboard/user/:id/history: scoreHistory, calendar, byCategory, byDifficulty, recent. */
export const useUserHistoryQuery = (userId, options = {}) =>
  useQuery({ queryKey: queryKeys.userHistory(userId), queryFn: get(`/leaderboard/user/${userId}/history`), enabled: Boolean(userId), ...options });

/** GET /multiplayer/rooms: waiting rooms (signed in only), refreshed every 30 s while visible. */
export const useOpenRoomsQuery = (enabled = true, options = {}) =>
  useQuery({
    queryKey: queryKeys.rooms,
    queryFn: get('/multiplayer/rooms'),
    enabled,
    select: (data) => asArray(data).filter((r) => !r.status || r.status === 'waiting'),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    ...options,
  });

/** GET /multiplayer/rooms/recent?limit=N: finished rooms with round winners. */
export const useRecentRoomsQuery = (limit = 12, options = {}) =>
  useQuery({ queryKey: queryKeys.recentRooms(limit), queryFn: get('/multiplayer/rooms/recent', { limit }), select: asArray, ...options });

/** GET /multiplayer/mine as a plain fetch (always an array), for queryClient.fetchQuery before a room action. */
export const fetchMyRooms = async (ctx) => asArray(await get('/multiplayer/mine')(ctx));

/** GET /multiplayer/mine: rooms you are in that are waiting or active. */
export const useMyRoomsQuery = (userId, options = {}) =>
  useQuery({ queryKey: queryKeys.myRooms(userId), queryFn: fetchMyRooms, enabled: Boolean(userId), select: asArray, ...options });

/**
 * GET /multiplayer/room/:roomId: the full room for one of its players (403 when you are not one,
 * 404 when it is gone). Socket events invalidate it; it never shows another room's data.
 */
export const useRoomQuery = (roomId, userId, options = {}) =>
  useQuery({
    queryKey: queryKeys.room(roomId, userId),
    queryFn: get(`/multiplayer/room/${roomId}`),
    enabled: Boolean(roomId && userId),
    placeholderData: undefined,
    staleTime: 5_000,
    // A safety net for a missed socket event; the events do the real work.
    refetchInterval: 20_000,
    ...options,
  });

/** GET /stats/platform: totals, 90 daily points, the hourly heatmap and difficulty stats. */
export const usePlatformStatsQuery = (options = {}) =>
  useQuery({ queryKey: queryKeys.platformStats, queryFn: get('/stats/platform'), staleTime: 5 * 60_000, ...options });

/** GET /tiers: [{ name, level, min, max }]. */
export const useTiersQuery = (options = {}) =>
  useQuery({ queryKey: queryKeys.tiers, queryFn: get('/tiers'), staleTime: Infinity, select: asArray, ...options });

/** GET /search?q= (palette). Pass an already debounced, trimmed query; empty disables it. */
export const useSearchQuery = (q, userId, options = {}) =>
  useQuery({ queryKey: queryKeys.search(q, userId), queryFn: get('/search', { q }), enabled: Boolean(q), staleTime: 60_000, ...options });
