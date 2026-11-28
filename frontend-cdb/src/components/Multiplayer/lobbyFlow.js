// Pure decisions behind the lobby: URL intents, "you're already in a room" conflicts, the
// create-room form rules and the open-room order. Unit-tested in lobbyFlow.test.js.
import { applySearchUpdates } from '../../utils/urlState.js';
import { MAX_PLAYERS } from './gameState.js';

export const MAX_CHALLENGES = 3;
export const ROOM_NAME_MAX = 60;

const ROOM_ID = /^[\w-]{1,100}$/;

/**
 * What the lobby URL asks for:
 * ?room=<roomId> → join that room; ?intent=quick-match; ?intent=create (focus the form).
 * A room wins over an intent. Anything else (or a malformed id) is null.
 * @param {string} search
 * @returns {{ type: 'join', roomId: string } | { type: 'quick-match' } | { type: 'create' } | null}
 */
export const parseLobbyIntent = (search) => {
  const params = new URLSearchParams(search);
  const room = params.get('room');
  if (room && ROOM_ID.test(room)) return { type: 'join', roomId: room };
  const intent = params.get('intent');
  if (intent === 'quick-match') return { type: 'quick-match' };
  if (intent === 'create') return { type: 'create' };
  return null;
};

/** The search string with the intent params removed (other params kept). */
export const clearIntentSearch = (search) => applySearchUpdates(search, { room: '', intent: '' });

/**
 * The room a 409 says you are already in ({ roomId, roomName }), or null for any other error.
 * @param {any} error
 */
export const conflictFromError = (error) => {
  const res = error?.response;
  if (res?.status !== 409 || !res.data?.roomId) return null;
  return { roomId: String(res.data.roomId), roomName: String(res.data.roomName ?? 'another room'), status: res.data.status ?? null };
};

/**
 * What to do before joining / creating / quick-matching, given the rooms you are in (/mine):
 * - 'go': you are already in the target room, just open it,
 * - 'ask': you are in another room; ask "Go to <room>" or "Leave it and continue",
 * - 'proceed': nothing in the way.
 * @param {{ mine: { roomId: string, roomName: string, status?: string }[] | null | undefined, targetRoomId?: string | null }} args
 * @returns {{ type: 'go', roomId: string } | { type: 'ask', room: { roomId: string, roomName: string, status?: string } } | { type: 'proceed' }}
 */
export const planRoomAction = ({ mine, targetRoomId = null }) => {
  const list = mine ?? [];
  if (targetRoomId && list.some((r) => r.roomId === targetRoomId)) return { type: 'go', roomId: targetRoomId };
  const other = list.find((r) => r.roomId !== targetRoomId);
  return other ? { type: 'ask', room: other } : { type: 'proceed' };
};

/**
 * Copy for the choice dialog.
 * @param {{ current: { roomName: string, status?: string | null }, target: { kind: 'join' | 'create' | 'quick-match', name?: string | null } }} args
 */
export const conflictCopy = ({ current, target }) => {
  const action =
    target.kind === 'quick-match'
      ? 'find a quick match'
      : target.kind === 'create'
        ? `create ${target.name || 'a new room'}`
        : `join ${target.name || 'this room'}`;
  const forfeit = current.status === 'active' ? ' You forfeit that battle.' : '';
  return {
    title: `You're in ${current.roomName}`,
    description: `Leave it and ${action}?${forfeit}`,
    goLabel: `Go to ${current.roomName}`,
    leaveLabel: current.status === 'active' ? 'Forfeit and continue' : 'Leave it and continue',
    tone: /** @type {'danger' | 'live'} */ (current.status === 'active' ? 'danger' : 'live'),
  };
};

/**
 * Inline errors for the create-room form (roomName, challenges); {} when it can be created.
 * @param {{ name: string, picked: string[] }} values
 */
export const validateCreateRoom = ({ name, picked }) => {
  /** @type {{ roomName?: string, challenges?: string }} */
  const errors = {};
  const trimmed = String(name ?? '').trim();
  if (!trimmed) errors.roomName = 'Name the room';
  else if (trimmed.length > ROOM_NAME_MAX) errors.roomName = `${ROOM_NAME_MAX} characters at most`;
  const count = picked?.length ?? 0;
  if (count === 0) errors.challenges = `Pick 1 to ${MAX_CHALLENGES} challenges`;
  else if (count > MAX_CHALLENGES) errors.challenges = `${MAX_CHALLENGES} challenges at most`;
  return errors;
};

/** Why Create is disabled (the first error), or ''. */
export const createBlocker = (errors) => errors.roomName ?? errors.challenges ?? '';

/**
 * Ticks or unticks a challenge; a new pick is ignored once `max` are picked (the rest lock).
 * @param {string[]} picked
 * @param {string} id
 */
export const togglePick = (picked, id, max = MAX_CHALLENGES) => {
  if (picked.includes(id)) return picked.filter((p) => p !== id);
  return picked.length >= max ? picked : [...picked, id];
};

/**
 * Challenges matching the picker filter (title or category, case-insensitive).
 * @param {any[]} challenges
 * @param {string} query
 */
export const filterChallenges = (challenges, query) => {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return challenges;
  return challenges.filter((c) => [c.title, c.category].some((v) => String(v ?? '').toLowerCase().includes(q)));
};

/** Open rooms, fullest first, then the longest waiting. */
export const sortOpenRooms = (rooms) =>
  [...(rooms ?? [])].sort(
    (a, b) =>
      (b.playerNames?.length ?? b.players?.length ?? 0) - (a.playerNames?.length ?? a.players?.length ?? 0) ||
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

/** Whether a lobby room has no free seat. */
export const isRoomFull = (room) => (room?.players?.length ?? room?.playerNames?.length ?? 0) >= MAX_PLAYERS;

/** "12 min", "3 h", "2 d" since `createdAt`. */
export const waitedFor = (createdAt, now) => {
  const minutes = Math.max(1, Math.round((now - new Date(createdAt).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / 1440)} d`;
};
