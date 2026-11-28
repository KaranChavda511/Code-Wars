// src/services/codeExecutor.js
// Grades user submissions in a separate, permission-restricted Node process (sandboxRunner.cjs).
import { fork } from "node:child_process";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FUNCTION_NAME_RE } from "../models/challenge.models.js";
import { HttpError } from "../utils/httpError.js";
import logger from "../utils/logger.js";

export const MAX_CODE_LENGTH = 50_000;
const MAX_TOTAL_MS = 15_000; // wall-clock budget per submission, however many tests it has
const MAX_CONCURRENT = Math.max(1, availableParallelism() - 1);
const MAX_QUEUE = 50;

const require = createRequire(import.meta.url);
const RUNNER = fileURLToPath(new URL("./sandboxRunner.cjs", import.meta.url));
const VM2_ENTRY = require.resolve("vm2");
const NODE_MODULES = path.resolve(path.dirname(VM2_ENTRY), "..");
// The child may read only its own file and vm2 with its dependencies: not .env, not the app.
const EXEC_ARGV = [
  "--permission",
  `--allow-fs-read=${RUNNER}`,
  ...["vm2", "acorn", "acorn-walk"].map((name) => `--allow-fs-read=${path.join(NODE_MODULES, name, "*")}`),
  "--max-old-space-size=64",
];

// FIFO semaphore: bounded parallelism and a bounded queue; one in-flight run per user.
let running = 0;
const queue = [];
const activeUsers = new Set();
const acquire = () => {
  if (running < MAX_CONCURRENT) {
    running++;
    return Promise.resolve();
  }
  if (queue.length >= MAX_QUEUE) throw new HttpError(503, "The code runner is busy, please try again in a moment");
  return new Promise((resolve) => queue.push(resolve));
};
const release = () => {
  const next = queue.shift();
  if (next) next();
  else running--;
};

const runInSandbox = (job, deadlineMs) =>
  new Promise((resolve, reject) => {
    const child = fork(RUNNER, [VM2_ENTRY], {
      execArgv: EXEC_ARGV,
      env: {}, // no secrets, no PATH
      stdio: ["ignore", "ignore", "ignore", "ipc"], // user console output is discarded
      serialization: "json",
    });
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill("SIGKILL");
      fn(value);
    };
    const timer = setTimeout(() => finish(reject, new Error("TIME_LIMIT")), deadlineMs);
    child.once("message", (results) => finish(resolve, results));
    child.once("error", (error) => finish(reject, error));
    child.once("exit", () => finish(reject, new Error("ABORTED")));
    child.send(job);
  });

const summarize = (testResults) => {
  const passedCount = testResults.filter((t) => t.passed).length;
  const first = testResults.find((t) => "output" in t);
  return {
    success: testResults.length > 0 && passedCount === testResults.length,
    testResults,
    passedCount,
    totalTests: testResults.length,
    output: first ? JSON.stringify(first.output) : null,
  };
};

/**
 * Runs `code` against every test case of `challenge`.
 * Never throws for user-code problems (they come back as failed tests); throws HttpError 429/503
 * when the caller already has a run in progress or the runner is saturated.
 * @param {string} code
 * @param {{ functionName?: string, timeLimit?: number, testCases?: { input: string, output: string }[] }} challenge
 * @param {{ userId?: string }} [options]
 */
export const executeSolution = async (code, challenge, { userId } = {}) => {
  const testCases = (challenge.testCases ?? []).map(({ input, output }) => ({ input, output }));
  if (typeof code !== "string" || !code.trim() || code.length > MAX_CODE_LENGTH) {
    return { ...summarize([]), error: `Code must be a non-empty string up to ${MAX_CODE_LENGTH} characters` };
  }
  if (!FUNCTION_NAME_RE.test(challenge.functionName ?? "")) {
    return { ...summarize([]), error: "Challenge has no valid function name" };
  }
  if (testCases.length === 0) {
    return { ...summarize([]), error: "Challenge has no test cases" };
  }
  if (userId) {
    if (activeUsers.has(userId)) throw new HttpError(429, "Your previous run is still in progress");
    activeUsers.add(userId);
  }

  const timeLimitMs = Math.min(Math.max(challenge.timeLimit ?? 2, 1), 10) * 1000;
  const deadlineMs = Math.min(timeLimitMs * testCases.length + 2000, MAX_TOTAL_MS);
  try {
    await acquire();
    try {
      const testResults = await runInSandbox(
        { code, functionName: challenge.functionName, testCases, timeLimitMs },
        deadlineMs
      );
      return summarize(testResults);
    } catch (error) {
      // Only constant messages reach the client: never forward text produced while user code ran.
      const message = error.message === "TIME_LIMIT" ? "Time limit exceeded" : "Execution aborted (memory or runtime limit)";
      if (error.message !== "TIME_LIMIT" && error.message !== "ABORTED") logger.warn(`Sandbox failure: ${error.message}`);
      const testResults = testCases.map(({ input, output }) => ({ passed: false, input, expected: output, error: message, runtime: 0 }));
      return { ...summarize(testResults), error: message };
    } finally {
      release();
    }
  } finally {
    if (userId) activeUsers.delete(userId);
  }
};
