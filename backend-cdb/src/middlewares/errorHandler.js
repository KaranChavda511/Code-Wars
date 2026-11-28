// src/middlewares/errorHandler.js
import env from "../config/env.js";
import logger from "../utils/logger.js";

export const notFoundHandler = (req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
};

const statusFor = (err) => {
  const explicit = err.status ?? err.statusCode; // HttpError, body-parser (400 bad JSON, 413 too large)
  if (Number.isInteger(explicit) && explicit >= 400 && explicit < 600) return explicit;
  if (err.name === "CastError" || err.name === "ValidationError") return 400;
  if (err.code === 11000) return 409; // MongoDB duplicate key
  return 500;
};

// Express 5 forwards rejected promises from async handlers here, so controllers just `throw`.
// eslint-disable-next-line no-unused-vars -- Express recognises error middleware by its 4 parameters
export const errorHandler = (err, req, res, next) => {
  const status = statusFor(err);
  if (status >= 500) {
    logger.error(err.message, { path: req.originalUrl, method: req.method, stack: err.stack });
  }
  let message = err.message || "Internal Server Error";
  if (err.code === 11000) message = `${Object.keys(err.keyValue ?? {}).join(", ") || "Value"} already in use`;
  if (status >= 500 && env.IS_PROD) message = "Internal Server Error"; // never leak internals in production
  // Room conflicts (409) tell the client which room you are already in, so it can offer to go there or leave.
  res.status(status).json({ success: false, message, ...(err.roomId && { roomId: err.roomId, roomName: err.roomName }) });
};
