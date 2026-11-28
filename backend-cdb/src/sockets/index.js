// src/sockets/index.js
import { Server } from "socket.io";
import { verifyToken } from "../middlewares/authMiddleware.js";
import User from "../models/user.models.js";
import { clearGameTimers, initGameTimers } from "../services/gameTimers.js";
import logger from "../utils/logger.js";
import { registerMultiplayerHandlers } from "./multiplayerHandlers.js";

const EVENTS_PER_WINDOW = 20;
const WINDOW_MS = 10_000;

export const createSocketServer = (httpServer, corsOptions) => {
  const io = new Server(httpServer, {
    cors: corsOptions,
    maxHttpBufferSize: 16 * 1024, // clients only send small control events
    // Re-run the auth middleware on reconnect, so expired tokens / deleted users can't resume.
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000, skipMiddlewares: false },
  });

  // Every socket is authenticated; identity used by handlers comes from here, never from payloads.
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string") return next(new Error("Authentication required"));
    try {
      const { id } = verifyToken(token);
      const user = await User.findById(id).select("username").lean();
      if (!user) return next(new Error("Authentication failed"));
      socket.data.userId = id;
      socket.data.username = user.username;
      return next();
    } catch (error) {
      logger.warn(`Socket auth failed: ${error.message}`);
      return next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    // Per-socket event throttle: a client flooding events is disconnected.
    let windowStart = Date.now();
    let count = 0;
    socket.use((packet, next) => {
      const now = Date.now();
      if (now - windowStart > WINDOW_MS) {
        windowStart = now;
        count = 0;
      }
      if (++count > EVENTS_PER_WINDOW) {
        logger.warn(`Socket ${socket.id} (user ${socket.data.userId}) exceeded the event rate; disconnecting`);
        socket.disconnect(true);
        return;
      }
      next();
    });

    registerMultiplayerHandlers(io, socket);
  });

  initGameTimers(io);
  return io;
};

export { clearGameTimers };
