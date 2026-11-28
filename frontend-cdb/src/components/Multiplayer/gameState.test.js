import { describe, expect, it } from 'vitest';
import {
  formatRoundResults,
  getCurrentChallengeId,
  getFinalStandings,
  formatClock,
  getBattlePlayers,
  getLastRound,
  getPlayerRoundStatus,
  getRoomView,
  getSecondsLeft,
  getTimerPhase,
  isRoomMember,
  refId,
  waitingLeaveCopy,
} from './gameState.js';

const alice = { _id: 'u1', username: 'alice' };
const bob = { _id: 'u2', username: 'bob' };
const carol = { _id: 'u3', username: 'carol' };

describe('refId', () => {
  it('reads populated and bare references alike', () => {
    expect(refId(alice)).toBe('u1');
    expect(refId('u2')).toBe('u2');
    expect(refId(null)).toBe('');
  });
});

describe('isRoomMember', () => {
  it('matches bare ids (lobby list) and populated users (room state)', () => {
    expect(isRoomMember({ players: [{ user: 'u1' }] }, 'u1')).toBe(true);
    expect(isRoomMember({ players: [{ user: bob }] }, 'u2')).toBe(true);
    expect(isRoomMember({ players: [{ user: 'u1' }] }, 'u9')).toBe(false);
    expect(isRoomMember({ players: [{ user: 'u1' }] }, undefined)).toBe(false);
  });
});

describe('getSecondsLeft', () => {
  const start = '2026-01-01T00:00:00.000Z';
  const startMs = Date.parse(start);

  it('counts down from the server start time', () => {
    expect(getSecondsLeft(start, 120, startMs)).toBe(120);
    expect(getSecondsLeft(start, 120, startMs + 30_500)).toBe(90);
  });

  it('never goes below zero or above the duration', () => {
    expect(getSecondsLeft(start, 120, startMs + 500_000)).toBe(0);
    expect(getSecondsLeft(start, 120, startMs - 10_000)).toBe(120);
  });

  it('shows the full duration before the game has a start time', () => {
    expect(getSecondsLeft(null, 120, Date.now())).toBe(120);
  });
});

describe('getCurrentChallengeId', () => {
  it('picks the challenge at the current index', () => {
    expect(getCurrentChallengeId({ challenges: ['c1', 'c2'], currentChallengeIndex: 1 })).toBe('c2');
    expect(getCurrentChallengeId({ challenges: [], currentChallengeIndex: 0 })).toBeNull();
    expect(getCurrentChallengeId(null)).toBeNull();
  });
});

describe('getBattlePlayers', () => {
  const players = [
    { user: alice, submissions: [{ challengeId: 'c1', correct: false }] },
    { user: bob, submissions: [{ challengeId: 'c0', correct: true }, { challengeId: 'c1', correct: true }] },
    { user: carol, submissions: [] },
    { user: { _id: 'u4', username: 'dev' }, submissions: [], left: true },
  ];

  it("keeps join order and reports each player's round status", () => {
    expect(getBattlePlayers(players, 'c1', { meId: 'u3' })).toEqual([
      { id: 'u1', username: 'alice', isMe: false, status: 'failed', solved: 0 },
      { id: 'u2', username: 'bob', isMe: false, status: 'solved', solved: 2 },
      { id: 'u3', username: 'carol', isMe: true, status: 'solving', solved: 0 },
      { id: 'u4', username: 'dev', isMe: false, status: 'left', solved: 0 },
    ]);
  });

  it('shows your submit as submitted while it is graded', () => {
    expect(getBattlePlayers(players, 'c1', { meId: 'u3', pendingFor: 'u3' })[2].status).toBe('submitted');
  });
});

describe('getPlayerRoundStatus', () => {
  it('ranks left over everything, then the submission, then grading', () => {
    expect(getPlayerRoundStatus({ left: true, submissions: [{ challengeId: 'c1', correct: true }] }, 'c1')).toBe('left');
    expect(getPlayerRoundStatus({ submissions: [{ challengeId: 'c1', correct: true }] }, 'c1', { grading: true })).toBe('solved');
    expect(getPlayerRoundStatus({ submissions: [{ challengeId: 'c0', correct: true }] }, 'c1')).toBe('solving');
    expect(getPlayerRoundStatus({ submissions: [] }, null)).toBe('solving');
  });
});

describe('getTimerPhase', () => {
  const start = '2026-01-01T10:00:00.000Z';
  const t0 = new Date(start).getTime();
  const at = (s) => getTimerPhase({ challengeStartTime: start, timerDuration: 120, now: t0 + s * 1000 });

  it('runs, warns at 30 s and turns urgent in the last 10 s', () => {
    expect(at(0)).toMatchObject({ phase: 'running', secondsLeft: 120, progress: 1 });
    expect(at(89.5)).toMatchObject({ phase: 'running', secondsLeft: 31 });
    expect(at(90)).toMatchObject({ phase: 'warn', secondsLeft: 30 });
    expect(at(110)).toMatchObject({ phase: 'urgent', secondsLeft: 10 });
    expect(at(119.2)).toMatchObject({ phase: 'urgent', secondsLeft: 1 });
  });

  it('grades for 5 s grace + 15 s after the clock hits 0, then waits on the server', () => {
    expect(at(120)).toMatchObject({ phase: 'grading', secondsLeft: 0, gradingLeft: 20, progress: 0 });
    expect(at(131)).toMatchObject({ phase: 'grading', gradingLeft: 9 });
    expect(at(200)).toMatchObject({ phase: 'grading', gradingLeft: 0 });
  });

  it('treats a missing start as a full clock', () => {
    expect(getTimerPhase({ challengeStartTime: null, timerDuration: 120, now: t0 })).toMatchObject({ phase: 'running', secondsLeft: 120 });
  });
});

describe('formatClock', () => {
  it('formats minutes and padded seconds', () => {
    expect(formatClock(125)).toBe('2:05');
    expect(formatClock(9)).toBe('0:09');
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('getRoomView', () => {
  const room = (over = {}) => ({
    status: 'waiting',
    owner: { _id: 'u1', username: 'alice' },
    players: [{ user: alice }, { user: bob }],
    challenges: ['c1', 'c2'],
    currentChallengeIndex: 0,
    ...over,
  });

  it('knows the host, the next host and when Start is allowed', () => {
    expect(getRoomView(room(), 'u1')).toMatchObject({ phase: 'waiting', isHost: true, alone: false, nextHost: 'bob', startBlocker: '', rounds: 2 });
    expect(getRoomView(room({ players: [{ user: alice }] }), 'u1')).toMatchObject({ alone: true, startBlocker: 'Needs at least 2 players' });
    expect(getRoomView(room(), 'u2')).toMatchObject({ isHost: false, nextHost: null, startBlocker: 'Only the host can start' });
  });

  it('reports forfeits, the round and whether you used your submission', () => {
    const active = room({
      status: 'active',
      currentChallengeIndex: 1,
      players: [{ user: alice, submissions: [{ challengeId: 'c2', correct: false }] }, { user: bob, left: true }],
    });
    expect(getRoomView(active, 'u1')).toMatchObject({ phase: 'active', round: 2, currentChallengeId: 'c2', hasSubmitted: true });
    expect(getRoomView(active, 'u2')).toMatchObject({ phase: 'forfeited', hasSubmitted: false });
    expect(getRoomView(room({ status: 'completed' }), 'u1').phase).toBe('completed');
    expect(getRoomView(null, 'u1')).toBeNull();
  });
});

describe('waitingLeaveCopy', () => {
  it('hands over, closes, or just leaves', () => {
    expect(waitingLeaveCopy({ isHost: true, alone: false, roomName: 'Scrim', nextHost: 'bob' })).toMatchObject({
      title: 'Leave and hand over the room?',
      description: 'bob becomes the host.',
    });
    expect(waitingLeaveCopy({ isHost: true, alone: true, roomName: 'Scrim' }).title).toBe('Leave and close the room?');
    expect(waitingLeaveCopy({ isHost: false, alone: false, roomName: 'Scrim' }).title).toBe('Leave Scrim?');
  });
});

describe('round results', () => {
  const players = [{ user: alice }, { user: bob }, { user: carol }];
  const results = [
    { challengeId: 'c1', rankings: [{ user: 'u2', submissionTime: 't1' }, { user: 'u1', submissionTime: 't2' }] },
    { challengeId: 'c2', rankings: [{ user: 'u1', submissionTime: 't3' }] },
  ];

  it('fills in usernames and challenge titles', () => {
    expect(formatRoundResults(results, players, { c1: 'Two Sum' })).toEqual([
      {
        challengeId: 'c1',
        title: 'Two Sum',
        rankings: [
          { userId: 'u2', username: 'bob', submissionTime: 't1' },
          { userId: 'u1', username: 'alice', submissionTime: 't2' },
        ],
      },
      { challengeId: 'c2', title: 'Challenge 2', rankings: [{ userId: 'u1', username: 'alice', submissionTime: 't3' }] },
    ]);
  });

  it('ranks the game by challenges solved, then by finishing places', () => {
    expect(getFinalStandings(results, players).map((r) => [r.username, r.solved])).toEqual([
      ['alice', 2],
      ['bob', 1],
      ['carol', 0],
    ]);
    // Tie on solved count: the better finishing place wins.
    const tie = [{ challengeId: 'c1', rankings: [{ user: 'u2' }, { user: 'u1' }] }];
    expect(getFinalStandings(tie, players).map((r) => r.username)).toEqual(['bob', 'alice', 'carol']);
  });
});

describe('final standings extras', () => {
  const players = [{ user: alice }, { user: bob, left: true }];
  const results = [
    { challengeId: 'c1', rankings: [{ user: 'u2' }, { user: 'u1' }] },
    { challengeId: 'c2', rankings: [] },
  ];

  it('counts round wins and marks forfeits', () => {
    expect(getFinalStandings(results, players)).toEqual([
      { userId: 'u2', username: 'bob', solved: 1, wins: 1, placeSum: 1, left: true },
      { userId: 'u1', username: 'alice', solved: 1, wins: 0, placeSum: 2, left: false },
    ]);
  });

  it('names the last round winner, or none', () => {
    expect(getLastRound(results.slice(0, 1), players)).toEqual({ round: 1, winner: 'bob', winnerId: 'u2' });
    expect(getLastRound(results, players)).toEqual({ round: 2, winner: null, winnerId: null });
    expect(getLastRound([], players)).toBeNull();
  });
});
