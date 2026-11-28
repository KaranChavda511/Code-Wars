// Pure helpers that turn the server's multiplayer room state (GET /api/multiplayer/room/:roomId)
// into what the room page displays. No React, no network: unit-tested in gameState.test.js.

/** Same cap the backend enforces when joining. */
export const MAX_PLAYERS = 5;
/** Submissions are accepted until the round's end plus this grace (backend SUBMIT_GRACE_MS). */
export const SUBMIT_GRACE_S = 5;
/** Then the server waits this long for late grading before it ranks the round (GRADING_WINDOW_MS). */
export const GRADING_WINDOW_S = 15;
/** The countdown turns amber at 30 s and red (urgent) in the last 10 s. */
export const WARN_AT_S = 30;
export const URGENT_AT_S = 10;

/** A Mongo reference as a string id, whether it arrived populated ({ _id }) or as a bare id. */
export const refId = (ref) => (ref && typeof ref === 'object' ? String(ref._id ?? '') : String(ref ?? ''));

/** Whether `userId` is one of the room's players (works for lobby rooms and full room state). */
export const isRoomMember = (room, userId) =>
  Boolean(userId) && (room?.players ?? []).some((p) => refId(p.user) === String(userId));

const toMs = (date) => (date ? new Date(date).getTime() : NaN);

/**
 * Whole seconds left on the current challenge, clamped to [0, timerDuration].
 * `challengeStartTime` is the server's ISO date; `now` is a millisecond timestamp.
 */
export const getSecondsLeft = (challengeStartTime, timerDuration, now) => {
  const duration = Number(timerDuration) || 0;
  const start = toMs(challengeStartTime);
  if (Number.isNaN(start)) return duration;
  const left = Math.ceil((start + duration * 1000 - now) / 1000);
  return Math.min(duration, Math.max(0, left));
};

/**
 * Where the current round's clock is:
 * - 'running' / 'warn' (≤ 30 s) / 'urgent' (≤ 10 s) while the round is open,
 * - 'grading' once it hits 0: the server still takes late submits (5 s) and grades them (15 s)
 *   before it announces the result. `gradingLeft` counts that window down (0 = any moment now).
 * `progress` is the share of the round left (1 → 0), for the ring.
 * @param {{ challengeStartTime?: any, timerDuration?: number, now: number }} args
 * @returns {{ phase: 'running' | 'warn' | 'urgent' | 'grading', secondsLeft: number, total: number, gradingLeft: number, progress: number }}
 */
export const getTimerPhase = ({ challengeStartTime, timerDuration, now }) => {
  const total = Number(timerDuration) || 0;
  const secondsLeft = getSecondsLeft(challengeStartTime, total, now);
  const progress = total > 0 ? secondsLeft / total : 0;
  if (secondsLeft > 0 || total === 0) {
    const phase = secondsLeft <= URGENT_AT_S ? 'urgent' : secondsLeft <= WARN_AT_S ? 'warn' : 'running';
    return { phase, secondsLeft, total, gradingLeft: 0, progress };
  }
  const resultsAt = toMs(challengeStartTime) + (total + SUBMIT_GRACE_S + GRADING_WINDOW_S) * 1000;
  const gradingLeft = Math.min(SUBMIT_GRACE_S + GRADING_WINDOW_S, Math.max(0, Math.ceil((resultsAt - now) / 1000)));
  return { phase: 'grading', secondsLeft: 0, total, gradingLeft, progress: 0 };
};

/** 125 → "2:05". */
export const formatClock = (seconds) => {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The id of the challenge being played now, or null (not started, or index out of range). */
export const getCurrentChallengeId = (room) => {
  const id = room?.challenges?.[room.currentChallengeIndex];
  return id ? refId(id) : null;
};

/** Players ranked by solved count for the game room's standings list. */
export const getPlayerStandings = (players, currentChallengeId) =>
  (players ?? []).map((player) => {
    const submissions = player.submissions ?? [];
    const current = currentChallengeId && submissions.find((s) => refId(s.challengeId) === currentChallengeId);
    return {
      id: refId(player.user),
      username: player.user?.username ?? 'Unknown',
      solved: submissions.filter((s) => s.correct).length,
      currentStatus: current ? (current.correct ? 'solved' : 'failed') : 'pending',
    };
  }).sort((a, b) => b.solved - a.solved);

/**
 * A player's state in the current round:
 * 'left' (forfeited) · 'solved' / 'failed' (their one submission) · 'submitted' (yours, being
 * graded right now) · 'solving'.
 * @param {any} player
 * @param {string | null} currentChallengeId
 * @param {{ grading?: boolean }} [options]
 * @returns {'left' | 'solved' | 'failed' | 'submitted' | 'solving'}
 */
export const getPlayerRoundStatus = (player, currentChallengeId, { grading = false } = {}) => {
  if (player?.left) return 'left';
  const current = currentChallengeId
    ? (player?.submissions ?? []).find((s) => refId(s.challengeId) === currentChallengeId)
    : undefined;
  if (current) return current.correct ? 'solved' : 'failed';
  return grading ? 'submitted' : 'solving';
};

/**
 * One chip per player for the battle strip, in join order: id, name, you or not, this round's
 * status and the rounds solved so far. `pendingFor` is your id while your submit is being graded.
 * @param {any[]} players
 * @param {string | null} currentChallengeId
 * @param {{ meId?: string | null, pendingFor?: string | null }} [options]
 */
export const getBattlePlayers = (players, currentChallengeId, { meId = null, pendingFor = null } = {}) =>
  (players ?? []).map((player) => {
    const id = refId(player.user);
    return {
      id,
      username: player.user?.username ?? 'Unknown',
      isMe: Boolean(meId) && id === String(meId),
      status: getPlayerRoundStatus(player, currentChallengeId, { grading: Boolean(pendingFor) && id === String(pendingFor) }),
      solved: (player.submissions ?? []).filter((s) => s.correct).length,
    };
  });

/**
 * What the room page shows for this viewer, from the room state:
 * - `phase`: 'waiting' | 'active' | 'completed', or 'forfeited' (active, but you left),
 * - `isHost`, `me` (your player entry), `alone` (the only player),
 * - `startBlocker`: why Start is disabled ('' when the host can start),
 * - `nextHost`: who becomes host if you (the host) leave a waiting room,
 * - `round` (1-based) of `rounds`, and whether you have used this round's submission.
 * @param {any} room
 * @param {string | null | undefined} userId
 */
export const getRoomView = (room, userId) => {
  if (!room) return null;
  const uid = userId ? String(userId) : '';
  const players = room.players ?? [];
  const me = players.find((p) => refId(p.user) === uid) ?? null;
  const isHost = Boolean(uid) && refId(room.owner) === uid;
  const status = room.status ?? 'waiting';
  const phase = status === 'active' && me?.left ? 'forfeited' : status;
  const others = players.filter((p) => refId(p.user) !== uid);
  const currentChallengeId = status === 'active' ? getCurrentChallengeId(room) : null;
  const myStatus = me && currentChallengeId ? getPlayerRoundStatus(me, currentChallengeId) : null;
  return {
    phase: /** @type {'waiting' | 'active' | 'completed' | 'forfeited'} */ (phase),
    isHost,
    me,
    alone: others.length === 0,
    playerCount: players.length,
    nextHost: isHost ? others[0]?.user?.username ?? null : null,
    startBlocker: !isHost ? 'Only the host can start' : players.length < 2 ? 'Needs at least 2 players' : '',
    round: (room.currentChallengeIndex ?? 0) + 1,
    rounds: room.challenges?.length ?? 0,
    currentChallengeId,
    hasSubmitted: myStatus === 'solved' || myStatus === 'failed',
  };
};

/**
 * Confirm copy for leaving a waiting room (spec: Flows). Host with others: hand over; host
 * alone: close; anyone else: leave by name.
 * @param {{ isHost: boolean, alone: boolean, roomName: string, nextHost?: string | null }} args
 */
export const waitingLeaveCopy = ({ isHost, alone, roomName, nextHost = null }) => {
  if (isHost && alone) {
    return { title: 'Leave and close the room?', description: "You're the only player, so the room closes.", confirmLabel: 'Close room', cancelLabel: 'Stay', tone: /** @type {const} */ ('danger') };
  }
  if (isHost) {
    return {
      title: 'Leave and hand over the room?',
      description: nextHost ? `${nextHost} becomes the host.` : 'The next player becomes the host.',
      confirmLabel: 'Leave room',
      cancelLabel: 'Stay',
      tone: /** @type {const} */ ('danger'),
    };
  }
  return { title: `Leave ${roomName}?`, description: 'Your seat goes to the next player who joins.', confirmLabel: 'Leave room', cancelLabel: 'Stay', tone: /** @type {const} */ ('danger') };
};

/**
 * Per-challenge rankings with usernames filled in (the server sends only user ids there).
 * `challengeTitles` maps challenge id -> title when known.
 */
export const formatRoundResults = (results, players, challengeTitles = {}) => {
  const names = new Map((players ?? []).map((p) => [refId(p.user), p.user?.username ?? 'Unknown']));
  return (results ?? []).map((round, index) => {
    const challengeId = refId(round.challengeId);
    return {
      challengeId,
      title: challengeTitles[challengeId] ?? `Challenge ${index + 1}`,
      rankings: (round.rankings ?? []).map((r) => ({
        userId: refId(r.user),
        username: names.get(refId(r.user)) ?? 'Unknown',
        submissionTime: r.submissionTime,
      })),
    };
  });
};

/**
 * Final standings over every finished round: most challenges solved first, ties broken by the
 * better (lower) sum of finishing places. Players who solved nothing are listed last. Each row
 * also has `wins` (rounds taken first) and `left` (forfeited).
 */
export const getFinalStandings = (results, players) => {
  const rows = new Map(
    (players ?? []).map((p) => [
      refId(p.user),
      { userId: refId(p.user), username: p.user?.username ?? 'Unknown', solved: 0, wins: 0, placeSum: 0, left: Boolean(p.left) },
    ])
  );
  for (const round of results ?? []) {
    (round.rankings ?? []).forEach((r, place) => {
      const row = rows.get(refId(r.user));
      if (!row) return;
      row.solved += 1;
      row.placeSum += place + 1;
      if (place === 0) row.wins += 1;
    });
  }
  return [...rows.values()].sort((a, b) => b.solved - a.solved || a.placeSum - b.placeSum);
};

/**
 * The newest finished round as { round (1-based), winner (username or null) }, or null before
 * the first round ends.
 */
export const getLastRound = (results, players) => {
  const list = results ?? [];
  if (!list.length) return null;
  const last = list[list.length - 1];
  const winnerId = refId(last.rankings?.[0]?.user);
  const winner = winnerId ? (players ?? []).find((p) => refId(p.user) === winnerId)?.user?.username ?? 'Unknown' : null;
  return { round: list.length, winner, winnerId: winnerId || null };
};
