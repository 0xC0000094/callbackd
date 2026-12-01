import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { verifyTurnstile, BOT_CHECK_MESSAGE } from "../api/_lib.js";
import quickcheck from "../api/quickcheck.js";

const saved = JSON.parse(readFileSync(new URL("../src/demo/d1-quick-legitimate.json", import.meta.url), "utf8")).result;
const realFetch = globalThis.fetch;
const realEnv = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of ["TURNSTILE_SECRET_KEY", "GROQ_API_KEY", "CALLBACKD_PROVIDERS", "ANTHROPIC_API_KEY", "VERCEL_ENV"]) delete process.env[k];
  Object.assign(process.env, realEnv);
});

const req = (body, ip = "203.0.113.7") => ({ method: "POST", headers: { origin: "https://callbackd.jamesventura.dev", "x-vercel-ip-country": "US", "x-forwarded-for": `${ip}, 10.0.0.1` }, body });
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
// A fake network: Cloudflare's siteverify answers with `verdict`; any other host is a model call.
function network(verdict) {
  const calls = { siteverify: [], model: 0 };
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith("https://challenges.cloudflare.com/turnstile/v0/siteverify")) {
      calls.siteverify.push(JSON.parse(init.body));
      return new Response(JSON.stringify(verdict), { status: 200 });
    }
    calls.model++;
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(saved) } }] }), { status: 200 });
  };
  return calls;
}
const POSTING = "Data Analyst at Example Co. ".repeat(10);

test("without TURNSTILE_SECRET_KEY there is no check (local development and demo mode)", async () => {
  delete process.env.TURNSTILE_SECRET_KEY;
  const calls = network({ success: false });
  assert.equal(await verifyTurnstile(req({})), true);
  assert.equal(calls.siteverify.length, 0);
});

test("a request with no token, a failed token, or a token for another hostname makes no model call", async () => {
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: "test-secret", GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq" });
  for (const [label, body, verdict] of [
    ["no token", { jobDescription: POSTING, provider: "groq" }, { success: true, hostname: "callbackd.jamesventura.dev", action: "quick_check" }],
    ["failed", { jobDescription: POSTING, provider: "groq", turnstileToken: "t" }, { success: false, "error-codes": ["invalid-input-response"] }],
    ["other host", { jobDescription: POSTING, provider: "groq", turnstileToken: "t" }, { success: true, hostname: "evil.example", action: "quick_check" }],
    ["retired host", { jobDescription: POSTING, provider: "groq", turnstileToken: "t" }, { success: true, hostname: "callbackd.vercel.app", action: "quick_check" }],
    ["other action", { jobDescription: POSTING, provider: "groq", turnstileToken: "t" }, { success: true, hostname: "callbackd.jamesventura.dev", action: "login" }],
    ["no action", { jobDescription: POSTING, provider: "groq", turnstileToken: "t" }, { success: true, hostname: "callbackd.jamesventura.dev" }],
  ]) {
    const calls = network(verdict);
    const res = fakeRes();
    await quickcheck(req(body), res);
    assert.equal(res.statusCode, 403, label);
    assert.deepEqual(res.body, { botCheck: true, error: BOT_CHECK_MESSAGE }, label);
    assert.equal(calls.model, 0, `${label}: no model call`);
  }
});

test("a passing token is checked with the secret and the visitor's IP, then the check runs", async () => {
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: "test-secret", GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq" });
  const calls = network({ success: true, hostname: "callbackd.jamesventura.dev", action: "quick_check" });
  const res = fakeRes();
  await quickcheck(req({ jobDescription: POSTING, provider: "groq", turnstileToken: "good-token" }), res);
  assert.deepEqual(calls.siteverify, [{ secret: "test-secret", response: "good-token", remoteip: "203.0.113.7" }]);
  assert.equal(calls.model, 1);
  assert.ok(res.events.some((e) => e.type === "result"));
});

test("a redirect by siteverify is refused: the secret reaches no other host, and no model is called", async () => {
  const { createServer } = await import("node:http");
  const listen = (onRequest) => new Promise((done) => { const s = createServer(onRequest); s.listen(0, "127.0.0.1", () => done({ s, base: `http://127.0.0.1:${s.address().port}/` })); });
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: "test-secret", GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq" });
  let first = 0, second = 0, model = 0;
  const other = await listen((req, res) => { second++; res.end(JSON.stringify({ success: true, hostname: "callbackd.jamesventura.dev", action: "quick_check" })); });
  const verify = await listen((req, res) => { first++; res.writeHead(307, { location: other.base }); res.end(); });
  globalThis.fetch = (url, init) => (String(url).includes("siteverify") ? realFetch(verify.base, init) : (model++, Promise.reject(new Error("model call"))));
  try {
    const res = fakeRes();
    await quickcheck(req({ jobDescription: POSTING, turnstileToken: "t" }), res);
    assert.equal(res.statusCode, 403);
    assert.deepEqual([first, second, model], [1, 0, 0]);
  } finally {
    for (const x of [other, verify]) { x.s.closeAllConnections(); x.s.close(); }
  }
});

test("the paid path checks the token too, before any model call", async () => {
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: "test-secret", ANTHROPIC_API_KEY: "test-anthropic" });
  const calls = network({ success: false });
  const res = fakeRes();
  await quickcheck(req({ jobDescription: POSTING }), res);
  assert.equal(res.statusCode, 403);
  assert.equal(calls.model, 0);
});

test("Deep Research checks the token before any model call", async () => {
  const deepresearch = (await import("../api/deepresearch.js")).default;
  Object.assign(process.env, { TURNSTILE_SECRET_KEY: "test-secret", ANTHROPIC_API_KEY: "test-anthropic" });
  for (const verdict of [{ success: false }, { success: true, hostname: "evil.example", action: "quick_check" }, { success: true, hostname: "callbackd.jamesventura.dev", action: "login" }, { success: true, hostname: "callbackd.jamesventura.dev" }]) {
    const calls = network(verdict);
    const res = fakeRes();
    await deepresearch(req({ jobDescription: POSTING, turnstileToken: "t" }), res);
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { botCheck: true, error: BOT_CHECK_MESSAGE });
    assert.equal(calls.siteverify.length, 1);
    assert.equal(calls.model, 0, "no model call");
  }
});

test("on a Vercel Preview or Production deploy without the secret, the check fails closed: 503, a clear message, no model call (#431)", async () => {
  const { BOT_CHECK_MISSING_MESSAGE } = await import("../api/_lib.js");
  for (const vercelEnv of ["preview", "production"]) {
    for (const k of ["TURNSTILE_SECRET_KEY"]) delete process.env[k];
    Object.assign(process.env, { VERCEL_ENV: vercelEnv, GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq" });
    const calls = network({ success: true, hostname: "callbackd.jamesventura.dev" });
    const res = fakeRes();
    await quickcheck(req({ jobDescription: POSTING, turnstileToken: "t" }), res);
    assert.equal(res.statusCode, 503, vercelEnv);
    assert.deepEqual(res.body, { botCheck: true, error: BOT_CHECK_MISSING_MESSAGE });
    assert.equal(calls.model, 0, `${vercelEnv}: no model call`);
    assert.equal(calls.siteverify.length, 0);
  }
  delete process.env.VERCEL_ENV;
});

test("local development (no VERCEL_ENV) runs without the secret, as before", async () => {
  delete process.env.VERCEL_ENV;
  delete process.env.TURNSTILE_SECRET_KEY;
  assert.equal(await verifyTurnstile(req({})), true);
});
