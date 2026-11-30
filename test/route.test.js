import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import providersHandler from "../api/providers.js";
import quickcheck from "../api/quickcheck.js";
import { finePrint } from "../src/finePrint.js";

const NAMES = ["ANTHROPIC_API_KEY", "GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "CALLBACKD_PROVIDERS", "TURNSTILE_SECRET_KEY"];
const realFetch = globalThis.fetch;
const realLog = console.log;
const realEnv = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  console.log = realLog;
  for (const k of NAMES) delete process.env[k];
  Object.assign(process.env, realEnv);
});
const req = (country, body) => ({ method: body ? "POST" : "GET", headers: { origin: "https://callbackd.jamesventura.dev", "x-vercel-ip-country": country }, body });
function fakeRes() {
  return {
    statusCode: 200, body: null, events: [],
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    setHeader() {}, flushHeaders() {},
    write(chunk) { this.events.push(chunk); },
    end() {},
  };
}
const SETUPS = {
  paid: { ANTHROPIC_API_KEY: "a", GROQ_API_KEY: "g", GEMINI_API_KEY: "m", OPENROUTER_API_KEY: "o", CALLBACKD_PROVIDERS: "groq,gemini,openrouter" },
  chain: { GROQ_API_KEY: "g", GEMINI_API_KEY: "m", OPENROUTER_API_KEY: "o", CALLBACKD_PROVIDERS: "groq,gemini,openrouter" },
  reordered: { GROQ_API_KEY: "g", GEMINI_API_KEY: "m", OPENROUTER_API_KEY: "o", CALLBACKD_PROVIDERS: "openrouter,groq" },
  neither: { GROQ_API_KEY: "g" },
};
const set = (name) => { for (const k of NAMES) delete process.env[k]; Object.assign(process.env, SETUPS[name]); };
const pageProviders = (country) => { const res = fakeRes(); providersHandler(req(country), res); return res.body.providers; };
const HOSTS = { "api.anthropic.com": "anthropic", "api.groq.com": "groq", "generativelanguage.googleapis.com": "gemini", "openrouter.ai": "openrouter" };

// The provider that a real Quick Check calls first, for this setup: every model call fails, so the chain tries them all.
async function firstCalled(country) {
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(HOSTS[new URL(url).hostname] ?? new URL(url).hostname); return new Response("{}", { status: 503 }); };
  console.log = () => {};
  const res = fakeRes();
  await quickcheck(req(country, { jobDescription: "Data Analyst at Example Co. ".repeat(10) }), res);
  return calls[0] ?? null;
}

test("with the paid key, the fine print names Anthropic and its data use", () => {
  set("paid");
  assert.equal(finePrint(pageProviders("US")), "Quick Check runs on Anthropic Claude, which does not train its models on the posting.");
});

test("with only the free chain, the fine print gives each provider its own phrase (#381)", () => {
  set("chain");
  assert.equal(finePrint(pageProviders("US")), "Quick Check runs on Groq, which does not train on the posting. If Groq is unavailable, it may run on Google Gemini, which may use the posting to improve its models, or on OpenRouter, whose free models may use the posting to improve their models. Each has a daily limit. Google Gemini is not used in the EEA, the UK, or Switzerland.");
});

test("with neither, there is no fine print", () => {
  set("neither");
  assert.deepEqual(pageProviders("US"), []);
  assert.equal(finePrint(pageProviders("US")), "");
});

test("the fine print's first provider is the one that a real Quick Check calls first, in every setup", async () => {
  for (const name of Object.keys(SETUPS)) {
    for (const country of ["US", "DE"]) {
      set(name);
      const named = pageProviders(country)[0]?.id ?? null;
      const called = await firstCalled(country);
      assert.equal(called, named, `${name}, ${country}: the page names ${named}, the check calls ${called}`);
    }
  }
});
