// src/config/db.js
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";
import logger from "../utils/logger.js";
import env from "./env.js";

const MAX_ATTEMPTS = 5;

/**
 * Connects with retries: DNS/auth blips are common while a paused Atlas cluster resumes.
 * After the first successful connection, the driver reconnects on its own.
 */
export const connectDB = async () => {
  for (let attempt = 1; ; attempt++) {
    try {
      const conn = await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 10_000 });
      logger.info(`MongoDB connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS) throw error;
      const delayMs = 2000 * attempt;
      logger.warn(`MongoDB connection attempt ${attempt}/${MAX_ATTEMPTS} failed (${error.message}); retrying in ${delayMs / 1000}s`);
      await sleep(delayMs);
    }
  }
};

export const disconnectDB = () => mongoose.disconnect();
