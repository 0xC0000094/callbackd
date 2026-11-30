import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { availableProviders } from "../api/_providers.js";
import quickcheck, { LIMIT_MESSAGE } from "../api/quickcheck.js";

const saved = JSON.parse(readFileSync(new URL("../src/demo/d1-quick-legitimate.json", import.meta.url), "utf8")).result;
const NAMES = ["GROQ_API_KEY", "OPENROUTER_API_KEY", "GEMINI_API_KEY", "CALLBACKD_PROVIDERS", "ANTHROPIC_API_KEY", "TURNSTILE_SECRET_KEY", "CALLBACKD_EVAL_UNTIL"];
const realFetch = globalThis.fetch;
const realLog = console.log;
const realEnv = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  console.log = realLog;
  for (const k of NAMES) delete process.env[k];
  Object.assign(process.env, realEnv);
});

const req = (country = "US") => ({ method: "POST", headers: { origin: "https://callbackd.jamesventura.dev", "x-vercel-ip-country": country }, body: { jobDescription: "Data Analyst at Example Co. ".repeat(10) } });
function fakeRes() {
  return {
    statusCode: 200, body: null, events: [],
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    setHeader() {}, flushHeaders() {},
    write(chunk) { this.events.push(JSON.parse(chunk.replace(/^data: /, ""))); },
    end() {},
  };
}
const hostOf = (url) => new URL(url).hostname;
const PROVIDER_OF = { "api.groq.com": "groq", "openrouter.ai": "openrouter", "generativelanguage.googleapis.com": "gemini" };
const ok = (host) => host === "generativelanguage.googleapis.com"
  ? new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(saved) }] } }] }), { status: 200 })
  : new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(saved) } }] }), { status: 200 });

// Each provider answers as `plan` says: "ok", a status number, "network", or "rubric". Returns the order of calls.
function providers(plan) {
  const order = [];
  globalThis.fetch = async (url) => {
    const id = PROVIDER_OF[hostOf(url)];
    order.push(id);
    const how = plan[id];
    if (how === "ok") return ok(hostOf(url));
    if (how === "network") throw new TypeError("fetch failed");
    if (how === "rubric") return new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), { status: 200 });
    return new Response("{}", { status: how });
  };
  return order;
}
function logs() {
  const lines = [];
  console.log = (line) => lines.push(JSON.parse(String(line)));
  return lines;
}
const env = (list) => Object.assign(process.env, { GROQ_API_KEY: "k1", OPENROUTER_API_KEY: "k2", GEMINI_API_KEY: "k3", CALLBACKD_PROVIDERS: list });

test("the chain follows the order of CALLBACKD_PROVIDERS, and skips unknown ids and repeats", () => {
  env("openrouter, groq, nothing, groq, gemini");
  assert.deepEqual(availableProviders(req()).map((p) => p.id), ["openrouter", "groq", "gemini"]);
  assert.deepEqual(availableProviders(req("DE")).map((p) => p.id), ["openrouter", "groq"], "no Gemini in the EEA");
});

test("without a provider in the request, Quick Check is served by the first provider that works", async () => {
  env("groq,gemini,openrouter");
  const order = providers({ groq: "ok" });
  const res = fakeRes();
  await quickcheck(req(), res);
  assert.deepEqual(order, ["groq"]);
  assert.deepEqual(res.events.find((e) => e.type === "result").served, { provider: "groq", model: "openai/gpt-oss-120b" });
});

for (const how of [429, 401, 403, 500, 503, "network", "rubric"]) {
  test(`a provider failure (${how}) moves the chain on to the next provider`, async () => {
    env("groq,gemini,openrouter");
    const order = providers({ groq: how, gemini: "ok" });
    const lines = logs();
    const res = fakeRes();
    await quickcheck(req(), res);
    assert.deepEqual(order, ["groq", "gemini"]);
    assert.equal(res.events.find((e) => e.type === "result").served.provider, "gemini");
    assert.equal(res.events.some((e) => e.type === "error"), false);
    assert.deepEqual(lines.map((l) => [l.provider, l.outcome]), [["groq", how === "network" ? "unreachable" : how === "rubric" ? "rubric" : how === 429 ? "limit" : how >= 500 ? "server" : "refused"], ["gemini", "ok"]]);
  });
}

test("when every provider fails, the page gets the run-out note, and each failure is logged", async () => {
  env("groq,gemini,openrouter");
  const order = providers({ groq: 429, gemini: 503, openrouter: 429 });
  const lines = logs();
  const res = fakeRes();
  await quickcheck(req(), res);
  assert.deepEqual(order, ["groq", "gemini", "openrouter"]);
  assert.deepEqual(res.events.at(-1), { type: "error", limit: true, error: LIMIT_MESSAGE });
  assert.equal(res.events.some((e) => e.type === "result"), false);
  assert.deepEqual(lines.map((l) => l.outcome), ["limit", "server", "limit"]);
  assert.ok(!JSON.stringify(lines).includes("Example Co") && !JSON.stringify(lines).includes("k1"));
});

test("a visitor in the EEA skips Gemini in the chain", async () => {
  env("groq,gemini,openrouter");
  const order = providers({ groq: 429, openrouter: "ok" });
  const res = fakeRes();
  await quickcheck(req("FR"), res);
  assert.deepEqual(order, ["groq", "openrouter"]);
});

test("with no chain and no paid key, the site stays demo-only (503) and calls no provider", async () => {
  Object.assign(process.env, { GROQ_API_KEY: "k1", CALLBACKD_PROVIDERS: "" });
  const order = providers({});
  const res = fakeRes();
  await quickcheck(req(), res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.demo, true);
  assert.deepEqual(order, []);
});

test("the chain runs only after the bot check passes", async () => {
  env("groq");
  process.env.TURNSTILE_SECRET_KEY = "test-secret";
  const order = providers({ groq: "ok" });
  globalThis.fetch = ((inner) => async (url, init) => (String(url).includes("siteverify") ? new Response(JSON.stringify({ success: false }), { status: 200 }) : inner(url, init)))(globalThis.fetch);
  const res = fakeRes();
  await quickcheck(req(), res);
  assert.equal(res.statusCode, 403);
  assert.deepEqual(order, []);
});
