// HTTP-level tests. Every request here is answered before any database query runs.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { issueToken } from "../src/middlewares/authMiddleware.js";

let server;
let baseUrl;

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

/**
 * @param {string} path
 * @param {Omit<RequestInit, "body" | "headers"> & { body?: unknown, token?: string, headers?: Record<string, string> }} [options]
 * @returns {Promise<{ status: number, headers: Headers, json(): Promise<any> }>}
 */
const request = (path, { body, token, headers, ...init } = {}) =>
  fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: typeof body === "string" ? body : body && JSON.stringify(body),
  });

describe("app", () => {
  it("serves /health", async () => {
    const res = await request("/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "healthy" });
  });

  it("gives reads a separate, larger rate-limit budget than writes (polling must not lock users out)", async () => {
    const statuses = await Promise.all(Array.from({ length: 120 }, () => request("/api/nope").then((r) => r.status)));
    expect(statuses.every((s) => s === 404)).toBe(true); // > RATE_LIMIT_MAX (100) reads, none rate-limited
    const res = await request("/api/nope");
    expect(res.headers.get("ratelimit-policy")).toMatch(/^"2000-in-15min"/);
  });

  it("returns JSON 404 for unknown routes", async () => {
    const res = await request("/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ success: false, message: "Route not found" });
  });

  it("sets security headers and no X-Powered-By", async () => {
    const res = await request("/health");
    expect(res.headers.get("x-powered-by")).toBeNull();
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("does not send CORS headers to unknown origins", async () => {
    const res = await request("/health", { headers: { Origin: "https://evil.example" } });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects malformed JSON with 400, not 500", async () => {
    const res = await request("/api/users/login", { method: "POST", body: "{bad json" });
    expect(res.status).toBe(400);
  });

  it("rejects NoSQL operator injection in login", async () => {
    const res = await request("/api/users/login", {
      method: "POST",
      body: { email: { $ne: null }, password: { $ne: null } },
    });
    expect(res.status).toBe(400);
  });

  it("validates signup input", async () => {
    const res = await request("/api/users/signup", {
      method: "POST",
      body: { username: "ab", email: "not-an-email", password: "short" },
    });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.errors.length).toBe(3);
  });

  it("requires a token for protected routes", async () => {
    expect((await request("/api/users/me")).status).toBe(401);
    expect((await request("/api/gemini/generate", { method: "POST", body: { text: "hi" } })).status).toBe(401);
  });

  it("rejects a forged token", async () => {
    const forged = issueToken({ _id: "000000000000000000000000", role: "admin" }).slice(0, -2) + "xx";
    expect((await request("/api/users/me", { token: forged })).status).toBe(401);
  });

  it("validates ObjectId params before querying", async () => {
    const res = await request("/api/challenges/not-an-id");
    expect(res.status).toBe(400);
  });

  it("validates code submissions", async () => {
    const token = issueToken({ _id: "000000000000000000000000", role: "user" });
    const res = await request("/api/code/run", { method: "POST", token, body: { code: 42, challengeId: "x" } });
    expect(res.status).toBe(400);
  });

  it("accepts primitive JSON test outputs but rejects invalid JSON", async () => {
    const token = issueToken({ _id: "000000000000000000000000", role: "user" });
    const body = (output) => ({ title: "t", functionName: "f", testCases: [{ input: "[1]", output }] });
    // Valid body passes validation and reaches the DB layer; only check it is not a 400 from validation.
    const bad = await request("/api/challenges", { method: "POST", token, body: body("not json") });
    expect(bad.status).toBe(400);
    expect((await bad.json()).message).toMatch(/JSON/);
    const { validationResult } = await import("express-validator");
    const { createChallengeRules } = await import("../src/middlewares/validate.js");
    const req = { body: body("3"), params: {}, query: {}, headers: {} };
    for (const rule of createChallengeRules.slice(0, -1)) await rule.run(req);
    expect(validationResult(req).isEmpty()).toBe(true);
  });

  it("validates palette search input and serves tiers without auth", async () => {
    expect((await request("/api/search")).status).toBe(400);
    expect((await request(`/api/search?q=${"x".repeat(51)}`)).status).toBe(400);
    const tiers = await request("/api/tiers");
    expect(tiers.status).toBe(200);
    expect((await tiers.json()).map((t) => t.name)).toEqual(["Apex", "Elite", "Challenger", "Rookie", "Unranked"]);
  });

  it("requires login for recommendations, quick match and leaving rooms", async () => {
    expect((await request("/api/challenges/recommended")).status).toBe(401);
    expect((await request("/api/multiplayer/quick-match", { method: "POST" })).status).toBe(401);
    expect((await request("/api/multiplayer/room/room-x/leave", { method: "POST" })).status).toBe(401);
  });

  it("caps Gemini generation options", async () => {
    const token = issueToken({ _id: "000000000000000000000000", role: "user" });
    const res = await request("/api/gemini/generate", {
      method: "POST",
      token,
      body: { text: "hi", maxOutputTokens: 1_000_000 },
    });
    expect(res.status).toBe(400);
  });
});
