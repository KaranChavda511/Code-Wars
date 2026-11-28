// src/services/sandboxRunner.cjs
// Child process that grades ONE submission. Started by codeExecutor.js with:
//   --permission + read access ONLY to this file and vm2 (+ its deps): no .env, no other files,
//   no child_process, no workers; an empty environment; a 64 MB heap; killed on a hard deadline.
// Inside, every test runs in a fresh vm2 VM with a CPU timeout. Defence in depth:
//   - user code runs inside a wrapper that converts its result to a JSON *string* and any error
//     to a *string* while still inside the VM (under the timeout), so no attacker-controlled
//     object, getter or toJSON ever runs on this side;
//   - the arguments are passed as a sandbox variable, never spliced into the source;
//   - off-heap memory APIs (ArrayBuffer, typed arrays, ...) are removed, because the heap cap
//     does not cover them.
"use strict";

const { VM, VMScript, VMError } = require(process.argv[2]);

const ERROR_PREFIX = "__CW_ERR__";
const OFF_HEAP = [
  "ArrayBuffer", "SharedArrayBuffer", "DataView", "Atomics", "Buffer", "WebAssembly",
  "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array",
  "Uint32Array", "Float16Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array",
];

const buildScript = (code, functionName) => `
const __cw = Object.freeze({ stringify: JSON.stringify, String });
for (const k of ${JSON.stringify(OFF_HEAP)}) {
  try { Object.defineProperty(globalThis, k, { value: undefined, writable: false, configurable: false }); } catch {}
}
(() => {
  try {
${code}
;
    const __out = ${functionName}(...__cwArgs);
    const __json = __cw.stringify(__out === undefined ? null : __out);
    return typeof __json === "string" ? __json : "null";
  } catch (e) {
    let m = "Error";
    try { m = __cw.String(e !== null && typeof e === "object" && "message" in e ? e.message : e); } catch {}
    throw ${JSON.stringify(ERROR_PREFIX)} + m;
  }
})();
`;

const parseValue = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// Test inputs are a JSON array of arguments ("[2, 3]"). Older challenges stored them as
// space/comma separated values ("2 3"), so fall back to splitting those.
const parseArgs = (text) => {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value : [value];
  } catch {
    return String(text).split(/[\s,]+/).filter(Boolean).map(parseValue);
  }
};

/** Only constant strings, or strings produced inside the VM, ever leave this function. */
const describeError = (error) => {
  if (typeof error === "string" && error.startsWith(ERROR_PREFIX)) {
    return error.slice(ERROR_PREFIX.length, ERROR_PREFIX.length + 300) || "Error";
  }
  // User throws can't reach here (the wrapper turns them into prefixed strings), so these objects
  // come from Node/vm2 themselves; we still only map them to constant messages.
  if (error?.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") return "Time limit exceeded";
  if (error instanceof VMError) return /async/i.test(error.message) ? "Async functions are not supported" : "Runtime error";
  return "Runtime error";
};

const grade = ({ code, functionName, testCases, timeLimitMs }) => {
  let script;
  try {
    script = new VMScript(buildScript(code, functionName)).compile();
  } catch (error) {
    // Compile errors come from V8 before any user code runs, so their message is safe to show.
    const message = error instanceof SyntaxError ? `SyntaxError: ${String(error.message).slice(0, 200)}` : "Invalid code";
    return testCases.map((tc) => ({ passed: false, input: parseArgs(tc.input), expected: parseValue(tc.output), error: message, runtime: 0 }));
  }

  return testCases.map((tc) => {
    const args = parseArgs(tc.input);
    const expected = parseValue(tc.output);
    // A fresh VM per test: no state leaks between cases.
    const vm = new VM({ timeout: timeLimitMs, sandbox: { __cwArgs: args }, eval: false, wasm: false, allowAsync: false });
    const start = performance.now();
    try {
      const raw = vm.run(script);
      const runtime = performance.now() - start;
      const output = typeof raw === "string" ? JSON.parse(raw) : null;
      return { passed: JSON.stringify(output) === JSON.stringify(expected), input: args, output, expected, runtime };
    } catch (error) {
      return { passed: false, input: args, expected, error: describeError(error), runtime: performance.now() - start };
    }
  });
};

/**
 * @typedef {{ code: string, functionName: string, testCases: { input: string, output: string }[], timeLimitMs: number }} Job
 */
process.once("message", (/** @type {any} */ message) => {
  /** @type {Job} */
  const job = message;
  let results;
  try {
    results = grade(job);
  } catch {
    results = job.testCases.map(() => ({ passed: false, error: "Runtime error", runtime: 0 }));
  }
  process.send(results, () => process.exit(0));
});
