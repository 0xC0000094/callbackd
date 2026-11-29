import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { availableProviders } from "../api/_providers.js";
import quickcheck, { SYSTEM_PROMPT } from "../api/quickcheck.js";

const KEYS = { GROQ_API_KEY: "test-groq", OPENROUTER_API_KEY: "test-openrouter", GEMINI_API_KEY: "test-gemini" };
const ALL = { ...KEYS, CALLBACKD_PROVIDERS: "groq,openrouter,gemini" };
const req = (country, body) => ({ method: "POST", headers: { origin: "https://callbackd.jamesventura.dev", ...(country ? { "x-vercel-ip-country": country } : {}) }, body });
const ids = (list) => list.map((p) => p.id);
const saved = JSON.parse(readFileSync(new URL("../src/demo/d1-quick-legitimate.json", import.meta.url), "utf8")).result;

const realFetch = globalThis.fetch;
const realEnv = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of [...Object.keys(ALL), "ANTHROPIC_API_KEY"]) delete process.env[k];
  Object.assign(process.env, realEnv);
});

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

test("a provider is offered only when its key is set and it is on CALLBACKD_PROVIDERS", () => {
  assert.deepEqual(availableProviders(req("US"), { ...KEYS }), []);
  assert.deepEqual(availableProviders(req("US"), { CALLBACKD_PROVIDERS: "groq,openrouter,gemini" }), []);
  assert.deepEqual(ids(availableProviders(req("US"), { ...KEYS, CALLBACKD_PROVIDERS: "groq" })), ["groq"]);
  assert.deepEqual(ids(availableProviders(req("US"), ALL)), ["groq", "openrouter", "gemini"]);
});

test("Gemini is hidden for EEA, UK, Swiss, and unknown visitors", () => {
  for (const country of ["DE", "FR", "IE", "NO", "IS", "LI", "GB", "CH", ""]) {
    assert.deepEqual(ids(availableProviders(req(country), ALL)), ["groq", "openrouter"], country || "unknown");
  }
  assert.deepEqual(ids(availableProviders(req("CA"), ALL)), ["groq", "openrouter", "gemini"]);
});

test("each entry has a data-use note, and no key reaches the page", () => {
  const list = availableProviders(req("US"), ALL);
  assert.match(list.find((p) => p.id === "groq").dataNote, /does not use your posting to train/);
  for (const id of ["openrouter", "gemini"]) assert.match(list.find((p) => p.id === id).dataNote, /may be used to train/);
  const text = JSON.stringify(list);
  for (const key of Object.values(KEYS)) assert.ok(!text.includes(key), key);
});

test("Quick Check with a provider sends the website's prompts and returns a rubric result", async () => {
  Object.assign(process.env, ALL);
  for (const [id, country] of [["groq", "US"], ["openrouter", "DE"], ["gemini", "US"]]) {
    let sent;
    globalThis.fetch = async (url, init) => {
      sent = { url: String(url), init };
      const content = JSON.stringify(saved);
      const body = id === "gemini" ? { candidates: [{ content: { parts: [{ text: content }] } }] } : { choices: [{ message: { content } }] };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const res = fakeRes();
    await quickcheck(req(country, { jobDescription: "x".repeat(200), provider: id }), res);
    const result = res.events.find((e) => e.type === "result")?.result;
    assert.equal(result?.overall_verdict, saved.overall_verdict, id);
    assert.equal(result.provider.id, id);
    const payload = JSON.parse(sent.init.body);
    const system = id === "gemini" ? payload.systemInstruction.parts[0].text : payload.messages[0].content;
    assert.equal(system, SYSTEM_PROMPT, id);
    assert.ok(!JSON.stringify(res.events).includes(process.env[`${id.toUpperCase()}_API_KEY`]), `${id}: no key in the answer`);
  }
});

test("the server refuses Gemini for an excluded country and a provider that is not on the list", async () => {
  Object.assign(process.env, ALL);
  globalThis.fetch = async () => { throw new Error("must not be called"); };
  for (const [provider, country] of [["gemini", "DE"], ["gemini", "GB"], ["gemini", ""], ["nope", "US"]]) {
    const res = fakeRes();
    await quickcheck(req(country, { jobDescription: "x".repeat(200), provider }), res);
    assert.equal(res.statusCode, 403, `${provider} ${country}`);
  }
  process.env.CALLBACKD_PROVIDERS = "groq";
  const res = fakeRes();
  await quickcheck(req("US", { jobDescription: "x".repeat(200), provider: "openrouter" }), res);
  assert.equal(res.statusCode, 403, "openrouter is not on the list");
});

test("an answer that does not follow the rubric is an error, not a result", async () => {
  Object.assign(process.env, ALL);
  for (const content of ["not json", JSON.stringify({ overall_verdict: "great", categories: {} }), JSON.stringify({ ...saved, categories: { ...saved.categories, salary_realism: { score: "blue" } } })]) {
    globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
    const res = fakeRes();
    await quickcheck(req("US", { jobDescription: "x".repeat(200), provider: "groq" }), res);
    assert.equal(res.events.some((e) => e.type === "result"), false, content.slice(0, 20));
    assert.ok(res.events.some((e) => e.type === "error"));
  }
});
