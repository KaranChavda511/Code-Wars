// src/controllers/multiplayerGameController.js
import { randomUUID } from "node:crypto";
import Challenge from "../models/challenge.models.js";
import MultiplayerSession from "../models/multiplayerSession.models.js";
import User from "../models/user.models.js";
import { executeSolution } from "../services/codeExecutor.js";
import { cancelRound, emitToRoom, scheduleRound, SUBMIT_GRACE_MS } from "../services/gameTimers.js";
import { HttpError, badRequest, forbidden, notFound } from "../utils/httpError.js";
import logger from "../utils/logger.js";

export const MAX_PLAYERS = 5;

const newPlayer = (userId) => ({ user: userId, socketId: null, submissions: [] });

/** Rooms the user is currently part of (waiting, or active and not forfeited). */
const currentRoomsOf = (userId, exceptRoomId = undefined) =>
  MultiplayerSession.find({
    status: { $in: ["waiting", "active"] },
    players: { $elemMatch: { user: userId, left: { $ne: true } } },
    ...(exceptRoomId && { roomId: { $ne: exceptRoomId } }),
  })
    .select("roomId roomName status")
    .lean();

/** One room at a time: joining/creating while in another room is a 409 the UI turns into a choice. */
const assertNotInAnotherRoom = async (userId, exceptRoomId = undefined) => {
  const [other] = await currentRoomsOf(userId, exceptRoomId);
  if (other) {
    const error = new HttpError(409, `You are already in "${other.roomName}". Leave it first.`);
    Object.assign(error, { roomId: other.roomId, roomName: other.roomName });
    throw error;
  }
};

/** Open rooms for the lobby (lightweight: no code, no submissions), with host and player names. */
export const listRooms = async (req, res) => {
  /** @type {any[]} populated owner / players.user */
  const rooms = await MultiplayerSession.find({ status: "waiting" })
    .select("roomId roomName owner players.user challenges status createdAt")
    .populate("owner", "username")
    .populate("players.user", "username")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.status(200).json(
    rooms.map((r) => ({
      ...r,
      owner: r.owner?._id ?? r.owner,
      host: r.owner?.username ?? null,
      players: r.players.map((p) => ({ user: p.user?._id ?? p.user })),
      playerNames: r.players.map((p) => p.user?.username).filter(Boolean),
    }))
  );
};

/** Recently finished games with each round's winner (Battle hub, lobby). */
export const recentRooms = async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(String(req.query.limit ?? "12"), 10) || 12, 1), 50);
  /** @type {any[]} populated players, rankings and challenges */
  const rooms = await MultiplayerSession.find({ status: "completed" })
    .select("roomId roomName players.user results createdAt")
    .populate("players.user", "username")
    .populate("results.rankings.user", "username")
    .populate("results.challengeId", "title")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  res.status(200).json(
    rooms.map((r) => ({
      roomId: r.roomId,
      roomName: r.roomName,
      date: r.createdAt,
      players: r.players.map((p) => p.user?.username).filter(Boolean),
      rounds: r.results.map((round) => ({
        challenge: round.challengeId?.title ?? null,
        winner: round.rankings[0]?.user?.username ?? null,
      })),
    }))
  );
};

/** The rooms you are in right now (used to resume a game and to guard against joining two). */
export const myRooms = async (req, res) => {
  res.status(200).json(await currentRoomsOf(req.user.id));
};

/** Current state of one room for its players: usernames populated, other players' code never sent. */
export const getRoom = async (req, res) => {
  const session = await MultiplayerSession.findOne({ roomId: req.params.roomId })
    .select("-players.submissions.code -players.socketId")
    .populate("players.user", "username")
    .populate("owner", "username")
    .lean();
  if (!session) throw notFound("Room not found");
  if (!session.players.some((p) => String(p.user?._id) === req.user.id)) throw forbidden("Join the room first");
  res.status(200).json(session);
};

export const createMultiplayerRoom = async (req, res) => {
  const { roomName, challenges } = req.body;
  await assertNotInAnotherRoom(req.user.id);
  const uniqueIds = [...new Set(challenges)];
  const found = await Challenge.countDocuments({ _id: { $in: uniqueIds } });
  if (found !== uniqueIds.length) throw notFound("One or more challenges not found");

  const session = await MultiplayerSession.create({
    roomId: `room-${randomUUID()}`,
    roomName,
    owner: req.user.id,
    challenges: uniqueIds,
    players: [newPlayer(req.user.id)],
    status: "waiting",
    timerDuration: 120,
  });
  logger.info(`Multiplayer room created: ${session.roomId} by ${req.user.id}`);
  res.status(201).json(session);
};

/** Atomically takes a seat: room must be waiting, not full, and not already contain the user. */
const takeSeat = (roomId, userId) =>
  MultiplayerSession.findOneAndUpdate(
    { roomId, status: "waiting", "players.user": { $ne: userId }, [`players.${MAX_PLAYERS - 1}`]: { $exists: false } },
    { $push: { players: newPlayer(userId) } },
    { returnDocument: "after" }
  );

export const joinMultiplayerRoom = async (req, res) => {
  const { roomId } = req.params;
  await assertNotInAnotherRoom(req.user.id, roomId);
  const session = await takeSeat(roomId, req.user.id);
  if (!session) {
    const existing = await MultiplayerSession.findOne({ roomId }).select("status players.user").lean();
    if (!existing) throw notFound("Room not found");
    if (existing.status !== "waiting") throw badRequest("Game already started");
    if (existing.players.some((p) => String(p.user) === req.user.id)) throw badRequest("Already in room");
    throw badRequest("Room is full");
  }
  logger.info(`User ${req.user.id} joined room ${roomId}`);
  res.status(200).json(session);
};

/** Quick match: the fullest open room with a free seat, or a fresh room with 2 random Easy/Medium challenges. */
export const quickMatch = async (req, res) => {
  const userId = req.user.id;
  await assertNotInAnotherRoom(userId);
  const candidates = await MultiplayerSession.find({
    status: "waiting",
    "players.user": { $ne: userId },
    [`players.${MAX_PLAYERS - 1}`]: { $exists: false },
  })
    .select("roomId players.user createdAt")
    .lean();
  candidates.sort(
    (a, b) => b.players.length - a.players.length || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  for (const room of candidates) {
    const session = await takeSeat(room.roomId, userId); // someone else may take the last seat first
    if (session) {
      logger.info(`Quick match: user ${userId} joined ${room.roomId}`);
      return res.status(200).json({ session, created: false });
    }
  }
  const picks = await Challenge.aggregate([
    { $match: { difficulty: { $in: ["Easy", "Medium"] } } },
    { $sample: { size: 2 } },
    { $project: { _id: 1 } },
  ]);
  if (!picks.length) throw notFound("No challenges available for a quick match");
  const session = await MultiplayerSession.create({
    roomId: `room-${randomUUID()}`,
    roomName: "Quick match",
    owner: userId,
    challenges: picks.map((c) => c._id),
    players: [newPlayer(userId)],
    status: "waiting",
    timerDuration: 120,
  });
  logger.info(`Quick match: user ${userId} opened ${session.roomId}`);
  return res.status(201).json({ session, created: true });
};

/**
 * Leave a room. Waiting: your seat is freed (the next player becomes host; the last one out
 * deletes the room). Active: you forfeit, keeping past submissions but making no further ones.
 */
export const leaveRoom = async (req, res) => {
  const { roomId } = req.params;
  const userId = req.user.id;
  const session = await MultiplayerSession.findOne({ roomId });
  if (!session) throw notFound("Room not found");
  const player = session.players.find((p) => String(p.user) === userId);
  if (!player) throw badRequest("You are not in this room");
  const me = await User.findById(userId).select("username").lean();

  if (session.status === "waiting") {
    session.players.pull(player._id);
    if (session.players.length === 0) {
      await session.deleteOne();
      logger.info(`Room ${roomId} closed: the last player left`);
      return res.status(200).json({ left: true, roomDeleted: true });
    }
    if (String(session.owner) === userId) session.owner = session.players[0].user;
    await session.save();
  } else if (session.status === "active") {
    if (player.left) return res.status(200).json({ left: true, roomDeleted: false });
    player.left = true;
    player.leftAt = new Date();
    if (session.players.every((p) => p.left)) {
      session.status = "completed";
      cancelRound(roomId);
    }
    await session.save();
  } else {
    return res.status(200).json({ left: true, roomDeleted: false }); // finished games need no action
  }
  emitToRoom(roomId, "playerLeft", { username: me?.username, hostId: String(session.owner) });
  logger.info(`User ${userId} left room ${roomId} (${session.status})`);
  return res.status(200).json({ left: true, roomDeleted: false });
};

export const startMultiplayerGame = async (req, res) => {
  const { roomId } = req.params;
  const session = await MultiplayerSession.findOne({ roomId });
  if (!session) throw notFound("Room not found");
  if (String(session.owner) !== req.user.id) throw forbidden("Only the room owner can start the game");
  if (session.status !== "waiting") throw badRequest("Game already started");
  if (session.players.length < 2) throw badRequest("At least 2 players are required to start the game");

  session.status = "active";
  session.currentChallengeIndex = 0;
  session.challengeStartTime = new Date();
  await session.save();

  // The server owns the round timer and tells every player; no client event is needed.
  scheduleRound(session);
  emitToRoom(roomId, "gameStarted", { message: "Game has started", timerDuration: session.timerDuration });
  logger.info(`Game started in room ${roomId} by owner ${req.user.id}`);
  res.status(200).json({ message: "Game started", session });
};

export const submitMultiplayerSolution = async (req, res) => {
  const submittedAt = new Date(); // ranking uses arrival time, not when grading finished
  const { roomId, code } = req.body;
  const userId = req.user.id;
  const session = await MultiplayerSession.findOne({ roomId }).lean();
  if (!session) throw notFound("Room not found");
  if (session.status !== "active") throw badRequest("Game is not active");

  const roundIndex = session.currentChallengeIndex;
  const currentChallengeId = session.challenges[roundIndex];
  const player = session.players.find((p) => String(p.user) === userId);
  if (!player) throw forbidden("Player not in room");
  if (player.left) throw forbidden("You left this game and can't submit any more");
  if (player.submissions.some((s) => String(s.challengeId) === String(currentChallengeId))) {
    throw badRequest("Already submitted for this challenge");
  }
  const deadline = new Date(session.challengeStartTime).getTime() + session.timerDuration * 1000 + SUBMIT_GRACE_MS;
  if (submittedAt.getTime() > deadline) throw badRequest("Time is up for this challenge");

  // Cheap checks above run first, so the sandbox only executes for legitimate submissions.
  const challenge = await Challenge.findById(currentChallengeId).lean();
  if (!challenge) throw notFound("Challenge not found");
  const result = await executeSolution(code, challenge, { userId });

  // Atomic, and pinned to the round this submission was made in: if the round has already
  // advanced, it is rejected instead of being recorded (and graded) against the next challenge.
  const { modifiedCount } = await MultiplayerSession.updateOne(
    {
      roomId,
      status: "active",
      currentChallengeIndex: roundIndex,
      players: { $elemMatch: { user: userId, left: { $ne: true }, "submissions.challengeId": { $ne: currentChallengeId } } },
    },
    {
      $push: {
        "players.$.submissions": { challengeId: currentChallengeId, code, correct: result.success, submissionTime: submittedAt },
      },
    }
  );
  if (modifiedCount === 0) throw badRequest("This round has ended or you already submitted");

  const submitter = await User.findById(userId).select("username").lean();
  emitToRoom(roomId, "solutionSubmitted", { username: submitter?.username, message: "Solution submitted" });
  logger.info(`User ${userId} submitted for challenge ${currentChallengeId} in room ${roomId}`);
  res.status(200).json({
    message: "Solution submitted",
    result: { success: result.success, passedCount: result.passedCount, totalTests: result.totalTests },
  });
};
