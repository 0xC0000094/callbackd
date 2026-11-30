import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import { finePrint } from "../src/finePrint.js";
import { availableProviders } from "../api/_providers.js";

const realEnv = { ...process.env };
afterEach(() => {
  for (const k of ["GROQ_API_KEY", "OPENROUTER_API_KEY", "GEMINI_API_KEY", "CALLBACKD_PROVIDERS"]) delete process.env[k];
  Object.assign(process.env, realEnv);
});
const chain = (country, list = "groq,gemini,openrouter") => {
  const env = { GROQ_API_KEY: "k1", GEMINI_API_KEY: "k2", OPENROUTER_API_KEY: "k3", CALLBACKD_PROVIDERS: list };
  return availableProviders({ headers: { "x-vercel-ip-country": country } }, env);
};

test("the fine print for the owner's order gives each provider its own phrase, and the Gemini line", () => {
  assert.equal(finePrint(chain("US")), "Quick Check runs on Groq, which does not train on the posting. If Groq is unavailable, it may run on Google Gemini, which may use the posting to improve its models, or on OpenRouter, whose free models may use the posting to improve their models. Each has a daily limit. Google Gemini is not used in the EEA, the UK, or Switzerland.");
});

test("a visitor in the EEA gets a chain without Gemini, and the fine print does not name it", () => {
  assert.equal(finePrint(chain("DE")), "Quick Check runs on Groq, which does not train on the posting. If Groq is unavailable, it may run on OpenRouter, whose free models may use the posting to improve their models. Each has a daily limit.");
});

test("one provider, and no providers", () => {
  assert.equal(finePrint(chain("US", "groq")), "Quick Check runs on Groq, which does not train on the posting. It has a daily limit.");
  assert.equal(finePrint(chain("US", "openrouter")), "Quick Check runs on OpenRouter, whose free models may use the posting to improve their models. It has a daily limit.");
  assert.equal(finePrint([]), "");
});

// Every order of the three, and every chain of one and two (#381): each provider in the route is named once, in the
// route's order, with its own phrase; no other provider is named; the Gemini line shows only when Gemini is in it.
const PHRASE = {
  groq: "Groq, which does not train on the posting",
  gemini: "Google Gemini, which may use the posting to improve its models",
  openrouter: "OpenRouter, whose free models may use the posting to improve their models",
};
const IDS = ["groq", "gemini", "openrouter"];
const orders = (items, size) => (size === 0 ? [[]] : items.flatMap((x) => orders(items.filter((y) => y !== x), size - 1).map((rest) => [x, ...rest])));
for (const size of [1, 2, 3]) {
  for (const order of orders(IDS, size)) {
    test(`fine print for the chain ${order.join(",")}`, () => {
      for (const country of ["US", "FR"]) {
        const route = chain(country, order.join(","));
        const text = finePrint(route);
        const positions = route.map((p) => text.indexOf(PHRASE[p.id]));
        assert.ok(positions.every((x) => x >= 0), `${country} ${order}: each provider has its phrase: ${text}`);
        assert.deepEqual([...positions].sort((a, b) => a - b), positions, "in the route's order");
        for (const id of IDS.filter((id) => !route.some((p) => p.id === id))) assert.ok(!text.includes(PHRASE[id].split(",")[0]), `${id} is not named`);
        assert.equal(text.includes("Google Gemini is not used in the EEA"), route.some((p) => p.id === "gemini"));
        if (route.length) assert.ok(text.startsWith(`Quick Check runs on ${PHRASE[route[0].id]}.`));
      }
    });
  }
}

test("the providers list gives the page each provider's short name and whether it may train", () => {
  assert.deepEqual(chain("US").map((p) => [p.id, p.name, p.trains]), [["groq", "Groq", false], ["gemini", "Google Gemini", true], ["openrouter", "OpenRouter", true]]);
});
