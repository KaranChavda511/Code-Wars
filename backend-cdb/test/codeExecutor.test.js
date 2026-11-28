import { describe, expect, it } from "vitest";
import { executeSolution } from "../src/services/codeExecutor.js";

const challenge = (overrides = {}) => ({
  functionName: "add",
  timeLimit: 1,
  testCases: [
    { input: "[1, 2]", output: "3" },
    { input: "[2, 5]", output: "7" },
  ],
  ...overrides,
});
const one = (input = "[1, 2]", output = "3") => ({ testCases: [{ input, output }] });

describe("executeSolution", () => {
  it("passes a correct solution", async () => {
    const result = await executeSolution("function add(a, b) { return a + b; }", challenge());
    expect(result).toMatchObject({ success: true, passedCount: 2, totalTests: 2, output: "3" });
  });

  it("supports const/arrow solutions (fresh VM per test case)", async () => {
    const result = await executeSolution("const add = (a, b) => a + b;", challenge());
    expect(result.success).toBe(true);
  });

  it("accepts legacy space/comma separated test inputs", async () => {
    const legacy = challenge({ testCases: [{ input: "2 3", output: "5" }, { input: "4, 6", output: "10" }] });
    const result = await executeSolution("function add(a, b) { return a + b; }", legacy);
    expect(result.success).toBe(true);
    expect(result.testResults[0].input).toEqual([2, 3]);
  });

  it("fails a wrong solution and reports per-test results", async () => {
    const result = await executeSolution("function add(a, b) { return a - b; }", challenge());
    expect(result.success).toBe(false);
    expect(result.passedCount).toBe(0);
    expect(result.testResults[0]).toMatchObject({ passed: false, output: -1, expected: 3 });
  });

  it("reports syntax errors helpfully", async () => {
    const result = await executeSolution("function add( {", challenge(one()));
    expect(result.testResults[0].error).toMatch(/^SyntaxError/);
  });

  it("stops a synchronous infinite loop without blocking the server", async () => {
    const started = Date.now();
    const result = await executeSolution("function add() { while (true) {} }", challenge());
    expect(result.success).toBe(false);
    expect(result.testResults[0].error).toBe("Time limit exceeded");
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it("stops an infinite loop hidden in toJSON (serialised inside the VM, under the timeout)", async () => {
    const result = await executeSolution("function add() { return { toJSON() { for (;;) {} } }; }", challenge(one()));
    expect(result.testResults[0].error).toBe("Time limit exceeded");
  });

  it("rejects async code (it would escape the CPU timeout)", async () => {
    const result = await executeSolution("async function add() { for (;;) await null; }", challenge(one()));
    expect(result.success).toBe(false);
    expect(result.testResults[0].error).toMatch(/async/i);
  });

  it("only returns strings for errors, so getters can't run outside the sandbox", async () => {
    const code = "function add(...a) { throw { get message() { return 'from-getter:' + a.length; } }; }";
    const result = await executeSolution(code, challenge(one()));
    expect(result.testResults[0].error).toBe("from-getter:2");
    expect(result.error).toBeUndefined(); // nothing user-made reaches the top-level error
  });

  it("gives user code no process, require, or off-heap memory APIs", async () => {
    const code =
      "function add() { return [typeof process, typeof require, typeof ArrayBuffer, typeof Uint8Array, typeof SharedArrayBuffer]; }";
    const result = await executeSolution(code, challenge(one("[]", "0")));
    expect(result.testResults[0].output).toEqual(["undefined", "undefined", "undefined", "undefined", "undefined"]);
  });

  it("kills a memory bomb with a constant message", async () => {
    const code = "function add() { const a = []; for (;;) a.push(new Array(1e6).fill(1)); }";
    const result = await executeSolution(code, challenge(one()));
    expect(result.success).toBe(false);
    expect(result.error).toBe("Execution aborted (memory or runtime limit)");
  });

  it("allows one run at a time per user", async () => {
    const slow = executeSolution("function add() { while (true) {} }", challenge(one()), { userId: "u1" });
    await expect(executeSolution("function add(a, b) { return a + b; }", challenge(), { userId: "u1" })).rejects.toMatchObject({
      status: 429,
    });
    await slow;
    const next = await executeSolution("function add(a, b) { return a + b; }", challenge(), { userId: "u1" });
    expect(next.success).toBe(true);
  });

  it("rejects an unsafe function name instead of interpolating it", async () => {
    const result = await executeSolution("function add() {}", challenge({ functionName: "add; process.exit()" }));
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/function name/i);
  });

  it("reports a challenge without test cases as failed (no divide-by-zero)", async () => {
    const result = await executeSolution("function add() {}", challenge({ testCases: [] }));
    expect(result).toMatchObject({ success: false, totalTests: 0, passedCount: 0 });
  });
});
