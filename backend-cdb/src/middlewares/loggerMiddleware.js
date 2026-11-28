// src/middlewares/loggerMiddleware.js
import morgan from "morgan";
import logger from "../utils/logger.js";

// One access-log line per request, routed through winston (health checks skipped).
const morganMiddleware = morgan(":method :url :status :response-time ms - :res[content-length]", {
  stream: { write: (message) => logger.info(message.trim()) },
  skip: (req) => req.url === "/health",
});

export default morganMiddleware;
