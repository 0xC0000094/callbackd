import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { availableProviders, evalChoice, evalWindowOpen, providerById, EVAL_MODELS } from "../api/_providers.js";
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
  for (const k of [...Object.keys(ALL), "ANTHROPIC_API_KEY", "CALLBACKD_EVAL_UNTIL"]) delete process.env[k];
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

test("the providers endpoint says whether Deep Research runs live (only with the paid key)", async () => {
  const handler = (await import("../api/providers.js")).default;
  const get = () => { const res = fakeRes(); handler({ method: "GET", headers: { origin: "https://callbackd.jamesventura.dev" } }, res); return res.body; };
  delete process.env.ANTHROPIC_API_KEY;
  Object.assign(process.env, { GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq" });
  assert.deepEqual({ ids: ids(get().providers), deep: get().deepResearch }, { ids: ["groq"], deep: false });
  process.env.ANTHROPIC_API_KEY = "test-anthropic";
  assert.equal(get().deepResearch, true);
});

async function runWithFailure(failure) {
  Object.assign(process.env, { GROQ_API_KEY: "test-groq-secret", CALLBACKD_PROVIDERS: "groq" });
  globalThis.fetch = failure;
  const logs = [];
  const realLog = console.log;
  console.log = (line) => logs.push(String(line));
  const res = fakeRes();
  try { await quickcheck(req("US", { jobDescription: "Data Analyst at Example Co. ".repeat(10), provider: "groq" }), res); }
  finally { console.log = realLog; }
  return { res, logs, error: res.events.find((e) => e.type === "error") };
}

test("a provider's 429 shows the limit message and logs the provider, outcome, and status, never the key or posting", async () => {
  const { error, logs } = await runWithFailure(async () => new Response("{}", { status: 429 }));
  assert.equal(error.limit, true);
  assert.equal(error.error, "Today's free checks have run out. Want to keep going? Use your own AI subscription: download the skill here.");
  assert.deepEqual(logs.map((l) => JSON.parse(l)), [{ event: "quickcheck_provider", provider: "groq", model: "openai/gpt-oss-120b", outcome: "limit", status: 429 }]);
  assert.ok(!logs.join("").includes("test-groq-secret") && !logs.join("").includes("Example Co"));
});

test("other provider failures keep the 'could not be reached' message and log their kind", async () => {
  for (const [fail, outcome, status] of [
    [async () => new Response("{}", { status: 401 }), "refused", 401],
    [async () => new Response("{}", { status: 503 }), "server", 503],
    [async () => { throw new TypeError("fetch failed"); }, "unreachable", 0],
  ]) {
    const { error, logs } = await runWithFailure(fail);
    assert.equal(error.limit, undefined, outcome);
    assert.equal(error.error, "Groq could not be reached. Try again or pick another model.");
    assert.deepEqual(JSON.parse(logs[0]), { event: "quickcheck_provider", provider: "groq", model: "openai/gpt-oss-120b", outcome, status });
  }
});

test("the eval window is open only before CALLBACKD_EVAL_UNTIL", () => {
  const now = Date.parse("2026-11-30T10:00:00Z");
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "2026-11-30T12:00:00Z" }, now), true);
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "2026-11-30T09:59:59Z" }, now), false);
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "2026-11-30T10:00:00Z" }, now), false);
  assert.equal(evalWindowOpen({}, now), false);
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "soon" }, now), false);
});

test("in the window, only a listed model of a provider with a key is picked; the country rule still holds", () => {
  const now = Date.parse("2026-11-30T10:00:00Z");
  const env = { ...KEYS, CALLBACKD_EVAL_UNTIL: "2026-11-30T12:00:00Z" };
  assert.equal(evalChoice(req("US"), "groq", "llama-3.3-70b-versatile", env, now).model, "llama-3.3-70b-versatile");
  assert.equal(evalChoice(req("US"), "groq", "some/unlisted-model", env, now), null);
  assert.equal(evalChoice(req("US"), "groq", "gemini-2.5-flash-lite", env, now), null, "a model under another provider");
  assert.equal(evalChoice(req("US"), "groq", "llama-3.3-70b-versatile", { ...env, GROQ_API_KEY: "" }, now), null, "no key");
  assert.equal(evalChoice(req("DE"), "gemini", "gemini-2.5-flash-lite", env, now), null, "Gemini in the EEA");
  assert.equal(evalChoice(req("US"), "gemini", "gemini-2.5-flash-lite", env, now).id, "gemini");
  assert.equal(evalChoice(req("US"), "groq", "llama-3.3-70b-versatile", env, Date.parse("2026-11-30T12:00:01Z")), null, "after the window");
  for (const [id, models] of Object.entries(EVAL_MODELS)) assert.ok(models.length > 0, id);
});

test("Quick Check sends the eval model only inside the window, and ignores it after", async () => {
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push(JSON.parse(init.body).model);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(saved) } }] }), { status: 200 });
  };
  const run = async (until) => {
    for (const k of Object.keys(ALL)) delete process.env[k];
    Object.assign(process.env, { GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq", CALLBACKD_EVAL_UNTIL: until });
    const res = fakeRes();
    await quickcheck(req("US", { jobDescription: "x".repeat(200), provider: "groq", model: "llama-3.3-70b-versatile" }), res);
    return res;
  };
  const open = await run(new Date(Date.now() + 3600e3).toISOString());
  assert.equal(open.events.find((e) => e.type === "result").result.provider.model, "llama-3.3-70b-versatile");
  const closed = await run(new Date(Date.now() - 1000).toISOString());
  assert.equal(closed.events.find((e) => e.type === "result").result.provider.model, "openai/gpt-oss-120b");
  assert.deepEqual(sent, ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"]);
  delete process.env.CALLBACKD_EVAL_UNTIL;
});

test("outside the window, a provider that is not on CALLBACKD_PROVIDERS is refused even with a listed model", async () => {
  Object.assign(process.env, { GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "" });
  delete process.env.CALLBACKD_EVAL_UNTIL;
  globalThis.fetch = async () => { throw new Error("must not be called"); };
  const res = fakeRes();
  await quickcheck(req("US", { jobDescription: "x".repeat(200), provider: "groq", model: "llama-3.3-70b-versatile" }), res);
  assert.equal(res.statusCode, 403);
});

const ODD_NAMES = ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf", "prototype", "__defineGetter__"];

test("provider and model names like 'constructor' or '__proto__' are refused cleanly, never looked up", () => {
  const now = Date.parse("2026-11-30T10:00:00Z");
  const env = { ...KEYS, CALLBACKD_EVAL_UNTIL: "2026-11-30T12:00:00Z" };
  for (const name of ODD_NAMES) {
    assert.equal(providerById(name), null, name);
    assert.equal(evalChoice(req("US"), name, "openai/gpt-oss-120b", env, now), null, `provider ${name}`);
    assert.equal(evalChoice(req("US"), "groq", name, env, now), null, `model ${name}`);
  }
  for (const odd of [["groq"], { toString: () => "groq" }, 42, null]) {
    assert.equal(providerById(odd), null, String(odd));
    assert.equal(evalChoice(req("US"), odd, "openai/gpt-oss-120b", env, now), null);
    assert.equal(evalChoice(req("US"), "groq", odd, env, now), null);
  }
});

for (const [label, until] of [["inside", () => new Date(Date.now() + 3600e3).toISOString()], ["outside", () => ""]]) {
  test(`Quick Check ${label} the eval window answers odd provider and model names with 403 and calls no provider`, async () => {
    globalThis.fetch = async () => { throw new Error("must not be called"); };
    for (const name of ODD_NAMES) {
      for (const body of [{ provider: name, model: "openai/gpt-oss-120b" }, { provider: "groq", model: name }, { provider: name }]) {
        for (const k of Object.keys(ALL)) delete process.env[k];
        Object.assign(process.env, { GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "", CALLBACKD_EVAL_UNTIL: until() });
        const res = fakeRes();
        await quickcheck(req("US", { jobDescription: "x".repeat(200), ...body }), res);
        assert.equal(res.statusCode, 403, `${JSON.stringify(body)}`);
        assert.equal(res.events.length, 0);
      }
    }
    delete process.env.CALLBACKD_EVAL_UNTIL;
  });
}

test("each result says which provider and model served it, and a server that ignores the model shows it", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(saved) } }] }), { status: 200 });
  Object.assign(process.env, { GROQ_API_KEY: "test-groq", CALLBACKD_PROVIDERS: "groq" });
  delete process.env.CALLBACKD_EVAL_UNTIL;
  const res = fakeRes();
  await quickcheck(req("US", { jobDescription: "x".repeat(200), provider: "groq", model: "llama-3.3-70b-versatile" }), res);
  const served = res.events.find((e) => e.type === "result").served;
  assert.deepEqual(served, { provider: "groq", model: "openai/gpt-oss-120b" });
  assert.ok(!JSON.stringify(res.events).includes("test-groq"));
});

test("an eval window more than 24 hours ahead counts as closed", () => {
  const now = Date.parse("2026-11-30T10:00:00Z");
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "2026-12-01T10:00:00Z" }, now), true, "exactly 24 h");
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "2026-12-01T10:00:01Z" }, now), false, "24 h and 1 s");
  assert.equal(evalWindowOpen({ CALLBACKD_EVAL_UNTIL: "2027-11-30T12:00:00Z" }, now), false, "a year too far");
});
