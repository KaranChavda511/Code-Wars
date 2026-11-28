import { describe, expect, it } from 'vitest';
import {
  clearIntentSearch,
  conflictCopy,
  conflictFromError,
  createBlocker,
  filterChallenges,
  isRoomFull,
  parseLobbyIntent,
  planRoomAction,
  sortOpenRooms,
  togglePick,
  validateCreateRoom,
  waitedFor,
} from './lobbyFlow.js';

describe('parseLobbyIntent', () => {
  it('reads a room to join, quick match and create', () => {
    expect(parseLobbyIntent('?room=room-1a2b')).toEqual({ type: 'join', roomId: 'room-1a2b' });
    expect(parseLobbyIntent('?intent=quick-match')).toEqual({ type: 'quick-match' });
    expect(parseLobbyIntent('intent=create')).toEqual({ type: 'create' });
  });

  it('prefers a room over an intent and ignores junk', () => {
    expect(parseLobbyIntent('?intent=create&room=room-9')).toEqual({ type: 'join', roomId: 'room-9' });
    expect(parseLobbyIntent('?room=../../x')).toBeNull();
    expect(parseLobbyIntent('?intent=delete')).toBeNull();
    expect(parseLobbyIntent('')).toBeNull();
  });

  it('clears only the intent params', () => {
    expect(clearIntentSearch('?room=room-1&tab=x')).toBe('?tab=x');
    expect(clearIntentSearch('?intent=quick-match')).toBe('');
  });
});

describe('room conflicts', () => {
  const mine = [{ roomId: 'room-a', roomName: 'Evening scrim', status: 'waiting' }];

  it('opens the room you are already in, asks about another, else proceeds', () => {
    expect(planRoomAction({ mine, targetRoomId: 'room-a' })).toEqual({ type: 'go', roomId: 'room-a' });
    expect(planRoomAction({ mine, targetRoomId: 'room-b' })).toEqual({ type: 'ask', room: mine[0] });
    expect(planRoomAction({ mine })).toEqual({ type: 'ask', room: mine[0] });
    expect(planRoomAction({ mine: [], targetRoomId: 'room-b' })).toEqual({ type: 'proceed' });
    expect(planRoomAction({ mine: undefined })).toEqual({ type: 'proceed' });
  });

  it('reads the room from a 409 body only', () => {
    const conflict = { response: { status: 409, data: { message: 'x', roomId: 'room-a', roomName: 'Evening scrim' } } };
    expect(conflictFromError(conflict)).toEqual({ roomId: 'room-a', roomName: 'Evening scrim', status: null });
    expect(conflictFromError({ response: { status: 409, data: { message: 'dup' } } })).toBeNull();
    expect(conflictFromError({ response: { status: 400, data: { roomId: 'room-a' } } })).toBeNull();
    expect(conflictFromError(new Error('x'))).toBeNull();
  });

  it('words the choice for each action, warning about a forfeit', () => {
    expect(conflictCopy({ current: mine[0], target: { kind: 'join', name: 'Friday hunt' } })).toMatchObject({
      title: "You're in Evening scrim",
      description: 'Leave it and join Friday hunt?',
      goLabel: 'Go to Evening scrim',
      leaveLabel: 'Leave it and continue',
      tone: 'live',
    });
    expect(conflictCopy({ current: mine[0], target: { kind: 'quick-match' } }).description).toBe('Leave it and find a quick match?');
    const live = conflictCopy({ current: { roomName: 'Duel', status: 'active' }, target: { kind: 'create', name: 'Mine' } });
    expect(live).toMatchObject({ description: 'Leave it and create Mine? You forfeit that battle.', tone: 'danger' });
  });
});

describe('create room form', () => {
  it('needs a 1–60 character name and 1–3 challenges', () => {
    expect(validateCreateRoom({ name: '  ', picked: [] })).toEqual({ roomName: 'Name the room', challenges: 'Pick 1 to 3 challenges' });
    expect(validateCreateRoom({ name: 'x'.repeat(61), picked: ['a'] })).toEqual({ roomName: '60 characters at most' });
    expect(validateCreateRoom({ name: 'Scrim', picked: ['a', 'b', 'c', 'd'] })).toEqual({ challenges: '3 challenges at most' });
    expect(validateCreateRoom({ name: 'Scrim', picked: ['a'] })).toEqual({});
  });

  it('names the first blocker for the disabled Create', () => {
    expect(createBlocker({ roomName: 'Name the room', challenges: 'Pick 1 to 3 challenges' })).toBe('Name the room');
    expect(createBlocker({ challenges: 'Pick 1 to 3 challenges' })).toBe('Pick 1 to 3 challenges');
    expect(createBlocker({})).toBe('');
  });

  it('locks new picks at 3 and unticks freely', () => {
    expect(togglePick(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
    expect(togglePick(['a', 'b', 'c'], 'd')).toEqual(['a', 'b', 'c']);
    expect(togglePick(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });

  it('filters by title or category', () => {
    const list = [
      { title: 'Two Sum', category: 'Arrays' },
      { title: 'Valid Anagram', category: 'Strings' },
    ];
    expect(filterChallenges(list, 'sum')).toEqual([list[0]]);
    expect(filterChallenges(list, ' STRINGS ')).toEqual([list[1]]);
    expect(filterChallenges(list, '')).toBe(list);
  });
});

describe('open rooms', () => {
  it('lists the fullest first, then the longest waiting', () => {
    const rooms = [
      { roomId: 'a', playerNames: ['x'], createdAt: '2026-01-01T10:00:00Z' },
      { roomId: 'b', playerNames: ['x', 'y'], createdAt: '2026-01-01T11:00:00Z' },
      { roomId: 'c', playerNames: ['x'], createdAt: '2026-01-01T09:00:00Z' },
    ];
    expect(sortOpenRooms(rooms).map((r) => r.roomId)).toEqual(['b', 'c', 'a']);
  });

  it('knows a full room and how long one has waited', () => {
    expect(isRoomFull({ players: [1, 2, 3, 4, 5] })).toBe(true);
    expect(isRoomFull({ players: [1] })).toBe(false);
    const now = new Date('2026-01-02T10:00:00Z').getTime();
    expect(waitedFor('2026-01-02T09:48:00Z', now)).toBe('12 min');
    expect(waitedFor('2026-01-02T07:00:00Z', now)).toBe('3 h');
    expect(waitedFor('2025-12-31T10:00:00Z', now)).toBe('2 d');
  });
});
