import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import quickcheck, { CHAIN_LIMITS, LIMIT_MESSAGE } from "../api/quickcheck.js";

const saved = { ...CHAIN_LIMITS };
const realFetch = globalThis.fetch;
const realLog = console.log;
const realEnv = { ...process.env };
afterEach(() => {
  Object.assign(CHAIN_LIMITS, saved);
  globalThis.fetch = realFetch;
  console.log = realLog;
  for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "CALLBACKD_PROVIDERS"]) delete process.env[k];
  Object.assign(process.env, realEnv);
});
function fakeRes() {
  return {
    statusCode: 200, events: [],
    status(c) { this.statusCode = c; return this; },
    json() { return this; },
    setHeader() {}, flushHeaders() {},
    write(chunk) { this.events.push(JSON.parse(chunk.replace(/^data: /, ""))); },
    end() {},
  };
}

test("providers that each time out end with the run-out note before the chain's deadline", async () => {
  // The real limits are 150 s for the chain and 55 s per call; here 300 ms and 200 ms, the same rule.
  Object.assign(CHAIN_LIMITS, { deadlineMs: 300, callMs: 200, minCallMs: 50 });
  Object.assign(process.env, { GROQ_API_KEY: "k1", GEMINI_API_KEY: "k2", OPENROUTER_API_KEY: "k3", CALLBACKD_PROVIDERS: "groq,gemini,openrouter" });
  const timeouts = [];
  // Each provider hangs until its call's timeout aborts it.
  globalThis.fetch = (url, init) => new Promise((_, reject) => {
    const started = performance.now();
    init.signal.addEventListener("abort", () => { timeouts.push(performance.now() - started); reject(init.signal.reason); });
  });
  const lines = [];
  console.log = (line) => lines.push(JSON.parse(String(line)));
  const res = fakeRes();
  // Monotonic, like the code under test: a wall-clock jump of about 3 s made this test fail (#94).
  const started = performance.now();
  await quickcheck({ method: "POST", headers: { origin: "https://callbackd.jamesventura.dev", "x-vercel-ip-country": "US" }, body: { jobDescription: "Data Analyst at Example Co. ".repeat(10) } }, res);
  const elapsed = performance.now() - started;
  assert.deepEqual(res.events.at(-1), { type: "error", limit: true, error: LIMIT_MESSAGE });
  assert.ok(elapsed < 380, `the chain ended after ${elapsed} ms, past the 300 ms deadline`);
  assert.ok(timeouts[1] < 150, `the second call got only the time left (${timeouts[1]} ms)`);
  assert.deepEqual(lines.map((l) => [l.provider, l.outcome]), [["groq", "unreachable"], ["gemini", "unreachable"], ["openrouter", "deadline"]]);
});

test("the chain's deadline uses the monotonic clock, so a jump of the wall clock does not move it (#94)", async () => {
  Object.assign(CHAIN_LIMITS, { deadlineMs: 300, callMs: 200, minCallMs: 50 });
  Object.assign(process.env, { GROQ_API_KEY: "k1", GEMINI_API_KEY: "k2", OPENROUTER_API_KEY: "k3", CALLBACKD_PROVIDERS: "groq,gemini,openrouter" });
  const realNow = Date.now;
  let calls = 0;
  // The wall clock jumps 3 s ahead at the first provider call, as it does on a machine whose clock is resynced.
  globalThis.fetch = (url, init) => new Promise((_, reject) => {
    if (++calls === 1) { const shift = 3000; Date.now = () => realNow() + shift; }
    init.signal.addEventListener("abort", () => reject(init.signal.reason));
  });
  console.log = () => {};
  try {
    const res = fakeRes();
    await quickcheck({ method: "POST", headers: { origin: "https://callbackd.jamesventura.dev", "x-vercel-ip-country": "US" }, body: { jobDescription: "Data Analyst at Example Co. ".repeat(10) } }, res);
    assert.equal(calls, 2, "the jump does not use up the deadline: the second provider is still called");
    assert.deepEqual(res.events.at(-1), { type: "error", limit: true, error: LIMIT_MESSAGE });
  } finally {
    Date.now = realNow;
  }
});
