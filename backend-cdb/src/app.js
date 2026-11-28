// src/app.js
// Builds the Express app without starting a server or a DB connection, so tests can use it directly.
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import env from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import morganMiddleware from "./middlewares/loggerMiddleware.js";
import { apiLimiter } from "./middlewares/rateLimiter.js";
import apiRoutes from "./routes/index.js";

export const corsOptions = {
  origin: (origin, callback) => {
    // No Origin header = same-origin or non-browser client (curl, health checks).
    const allowed = !origin || env.ALLOWED_ORIGINS.includes("*") || env.ALLOWED_ORIGINS.includes(origin);
    callback(null, allowed); // disallowed origins get no CORS headers, so the browser blocks them
  },
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

export const createApp = () => {
  const app = express();

  if (env.TRUST_PROXY > 0) app.set("trust proxy", env.TRUST_PROXY);

  app.use(helmet()); // JSON-only API: helmet's defaults (incl. a strict CSP) fit as-is
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  // Express 5 leaves req.body undefined when no body was sent; handlers can always destructure it.
  app.use((req, res, next) => {
    req.body ??= {};
    next();
  });
  app.use(morganMiddleware);

  app.get("/health", (req, res) => {
    res.status(200).json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    });
  });

  app.use("/api", apiLimiter, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};
