// src/utils/logger.js
import path from "node:path";
import winston from "winston";

const isProd = process.env.NODE_ENV === "production";
const logDir = process.env.LOG_DIR || "logs";

// errors({ stack: true }) keeps stack traces; metadata (path, method, ...) is printed after the message.
const devFormat = winston.format.combine(
  winston.format.errors({ stack: true }),
  winston.format.timestamp(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
    return `[${timestamp}] ${level.toUpperCase()}: ${message}${extra}${stack ? `\n${stack}` : ""}`;
  })
);

const jsonFormat = winston.format.combine(
  winston.format.errors({ stack: true }),
  winston.format.timestamp(),
  winston.format.json()
);

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: isProd ? jsonFormat : devFormat,
  transports: [
    new winston.transports.Console({ silent: process.env.NODE_ENV === "test" }),
    new winston.transports.File({ filename: path.join(logDir, "error.log"), level: "error", format: jsonFormat }),
    new winston.transports.File({ filename: path.join(logDir, "combined.log"), format: jsonFormat }),
  ],
  exceptionHandlers: [new winston.transports.File({ filename: path.join(logDir, "exceptions.log") })],
  rejectionHandlers: [new winston.transports.File({ filename: path.join(logDir, "exceptions.log") })],
});

export default logger;
