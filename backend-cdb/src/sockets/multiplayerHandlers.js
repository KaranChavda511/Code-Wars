// src/sockets/multiplayerHandlers.js
// Real-time side of multiplayer games. Clients only JOIN a game room here (after a membership
// check); everything else (start, submissions, round results) is announced by the server from
// the REST handlers and the round timers in services/gameTimers.js.
import MultiplayerSession from "../models/multiplayerSession.models.js";
import logger from "../utils/logger.js";

const isRoomId = (value) => typeof value === "string" && value.length > 0 && value.length <= 100;
const fail = (socket, message) => socket.emit("gameError", { message });

export const registerMultiplayerHandlers = (io, socket) => {
  const { userId, username } = socket.data;

  socket.on("mpJoinRoom", async (payload) => {
    try {
      const roomId = payload?.roomId;
      if (!isRoomId(roomId)) return fail(socket, "Invalid room");
      if (socket.rooms.has(roomId)) return; // already joined (e.g. reconnect)
      const isMember = await MultiplayerSession.exists({ roomId, "players.user": userId });
      if (!isMember) return fail(socket, "Join the room first");
      socket.join(roomId);
      socket.to(roomId).emit("playerJoined", { roomId, username });
    } catch (error) {
      logger.error(`Socket mpJoinRoom failed: ${error.message}`);
      fail(socket, "Server error");
    }
  });
};
