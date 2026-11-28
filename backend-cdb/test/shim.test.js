// The vendored buffer-equal-constant-time shim (Node 25+ removed buffer.SlowBuffer).
import { createRequire } from "node:module";
import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const bufferEq = require("buffer-equal-constant-time");

describe("buffer-equal-constant-time shim", () => {
  it("is the local shim", () => {
    expect(require.resolve("buffer-equal-constant-time")).toMatch(/shims[\\/]buffer-equal-constant-time/);
  });

  it("compares buffers", () => {
    expect(bufferEq(Buffer.from("abc"), Buffer.from("abc"))).toBe(true);
    expect(bufferEq(Buffer.from("abc"), Buffer.from("abd"))).toBe(false);
    expect(bufferEq(Buffer.from("abc"), Buffer.from("ab"))).toBe(false);
    expect(bufferEq("abc", Buffer.from("abc"))).toBe(false);
  });

  it("keeps jsonwebtoken working end to end", () => {
    const token = jwt.sign({ a: 1 }, "secret", { algorithm: "HS256" });
    expect(jwt.verify(token, "secret", { algorithms: ["HS256"] })).toMatchObject({ a: 1 });
    expect(() => jwt.verify(token, "wrong", { algorithms: ["HS256"] })).toThrow(/invalid signature/);
  });
});
