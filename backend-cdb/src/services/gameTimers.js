// src/services/gameTimers.js
// Server-owned round timers for multiplayer games. Started by the REST start handler (not by a
// client event) and rebuilt from MongoDB on boot, so a restart never leaves a game stuck.
import MultiplayerSession from "../models/multiplayerSession.models.js";
import logger from "../utils/logger.js";

/** Submissions are accepted until round end + this grace (network latency). */
export const SUBMIT_GRACE_MS = 5_000;
/** Rankings wait for submissions accepted inside the grace window to finish grading (≤ 15 s). */
const GRADING_WINDOW_MS = 15_000;

const timers = new Map(); // roomId -> timeout handle
let io = null;

/** Called once with the Socket.IO server so timers can notify rooms. */
export const initGameTimers = (socketServer) => {
  io = socketServer;
};

const roundEndsAt = (session) =>
  new Date(session.challengeStartTime).getTime() + session.timerDuration * 1000 + SUBMIT_GRACE_MS + GRADING_WINDOW_MS;

/** Computes rankings for the current round and advances (or completes) the game. */
export const endCurrentRound = async (session) => {
  const currentChallengeId = String(session.challenges[session.currentChallengeIndex]);
  const rankings = session.players
    .map((player) => ({
      user: player.user,
      submission: player.submissions.find((s) => String(s.challengeId) === currentChallengeId && s.correct),
    }))
    .filter((r) => r.submission)
    .map((r) => ({ user: r.user, submissionTime: r.submission.submissionTime }))
    .sort((a, b) => new Date(a.submissionTime).getTime() - new Date(b.submissionTime).getTime());

  session.results.push({ challengeId: currentChallengeId, rankings });
  if (session.currentChallengeIndex < session.challenges.length - 1) {
    session.currentChallengeIndex += 1;
    session.challengeStartTime = new Date();
  } else {
    session.status = "completed";
  }
  await session.save();
  return session;
};

const onRoundTimer = async (roomId, roundIndex) => {
  timers.delete(roomId);
  try {
    // Only end the round we scheduled for (guards against a stale or duplicate timer).
    const session = await MultiplayerSession.findOne({ roomId, status: "active", currentChallengeIndex: roundIndex });
    if (!session) return;
    const updated = await endCurrentRound(session);
    io?.to(roomId).emit("challengeEnded", { roomId, message: "Challenge time ended", results: updated.results.at(-1) });
    if (updated.status === "active") {
      io?.to(roomId).emit("nextChallenge", { roomId, challengeIndex: updated.currentChallengeIndex });
      scheduleRound(updated);
    } else {
      io?.to(roomId).emit("gameCompleted", { roomId, results: updated.results });
    }
  } catch (error) {
    logger.error(`Ending round failed for ${roomId}: ${error.message}`);
  }
};

/** (Re)schedules the end of the session's current round. */
export const scheduleRound = (session) => {
  const { roomId, currentChallengeIndex } = session;
  clearTimeout(timers.get(roomId));
  const delay = Math.max(0, roundEndsAt(session) - Date.now());
  const timer = setTimeout(() => onRoundTimer(roomId, currentChallengeIndex), delay);
  timer.unref(); // never keeps the process alive during shutdown
  timers.set(roomId, timer);
};

/** On boot: resume timers for games that were active when the server stopped. */
export const resumeActiveGames = async () => {
  const active = await MultiplayerSession.find({ status: "active" })
    .select("roomId currentChallengeIndex challengeStartTime timerDuration")
    .lean();
  active.forEach(scheduleRound);
  if (active.length) logger.info(`Resumed timers for ${active.length} active game(s)`);
};

/** Stops a room's round timer (e.g. everyone left an active game). */
export const cancelRound = (roomId) => {
  clearTimeout(timers.get(roomId));
  timers.delete(roomId);
};

export const clearGameTimers = () => {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
};

/** Emits to everyone in a game room (no-op before the socket server exists, e.g. in tests). */
export const emitToRoom = (roomId, event, payload) => {
  io?.to(roomId).emit(event, { roomId, ...payload });
};
