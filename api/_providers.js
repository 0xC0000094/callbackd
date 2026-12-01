// The free model providers that Quick Check can use instead of the paid key (the owner's decision, 2026-11-29).
// A provider is offered only when its key is set on the server AND it is on CALLBACKD_PROVIDERS, so it goes live only
// after its quality eval passes. Keys never leave the server.

// EEA (EU 27, Iceland, Liechtenstein, Norway), the UK, and Switzerland: the Gemini free tier may not serve them.
export const NO_GEMINI_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
]);

// A failed provider call: the HTTP status (0 for a timeout or a network error) and its kind, so the server can log it
// and tell a reached limit apart from other failures. It never carries the key or the posting.
export class ProviderError extends Error {
  constructor(status, cause) {
    super(status ? `provider answered ${status}` : `provider not reached (${cause})`);
    this.status = status;
    this.kind = status === 429 ? "limit" : status === 401 || status === 403 ? "refused" : status >= 500 ? "server" : status ? "other" : "unreachable";
  }
}

// timeoutMs: at most 55 s per call, and less when the Quick Check chain's deadline is near (#363).
export const CALL_TIMEOUT_MS = 55000;
async function post(endpoint, init, timeoutMs = CALL_TIMEOUT_MS) {
  let resp;
  try {
    // A redirect is an error: fetch drops only Authorization on another host, so Gemini's x-goog-api-key would go along.
    resp = await fetch(endpoint, { ...init, redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new ProviderError(0, e?.name === "TimeoutError" ? "timeout" : "network");
  }
  if (!resp.ok) throw new ProviderError(resp.status);
  return resp.json();
}

const openAiCompatible = (endpoint, extraHeaders = {}) => async ({ key, model, system, user, timeoutMs }) => {
  const data = await post(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...extraHeaders },
    body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }], response_format: { type: "json_object" } }),
  }, timeoutMs);
  return data.choices?.[0]?.message?.content || "";
};

export const PROVIDERS = {
  groq: {
    label: "Groq",
    name: "Groq",
    envKey: "GROQ_API_KEY",
    envModel: "GROQ_MODEL",
    model: "openai/gpt-oss-120b",
    dataNote: "Groq does not use your posting to train models.",
    trains: false,
    call: openAiCompatible("https://api.groq.com/openai/v1/chat/completions"),
  },
  openrouter: {
    label: "OpenRouter (free model)",
    name: "OpenRouter",
    envKey: "OPENROUTER_API_KEY",
    envModel: "OPENROUTER_MODEL",
    model: "nvidia/nemotron-3.5-super-vl:free",
    dataNote: "Your posting may be used to train this provider's models.",
    trains: true,
    call: openAiCompatible("https://openrouter.ai/api/v1/chat/completions", { "X-Title": "callbackd" }),
  },
  gemini: {
    label: "Gemini (free tier)",
    name: "Google Gemini",
    envKey: "GEMINI_API_KEY",
    envModel: "GEMINI_MODEL",
    model: "gemini-3.5-flash-lite",
    dataNote: "Your posting may be used to train this provider's models.",
    trains: true,
    excludedCountries: NO_GEMINI_COUNTRIES,
    call: async ({ key, model, system, user, timeoutMs }) => {
      const data = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }, timeoutMs);
      return data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    },
  },
};

// The visitor's country from Vercel's request header; "" when unknown.
export const visitorCountry = (req) => String(req.headers?.["x-vercel-ip-country"] || "").toUpperCase();

// The providers that this visitor may use, in the order of CALLBACKD_PROVIDERS: that order is the Quick Check
// fallback chain (the owner's design, #318). Unknown ids and repeats are skipped; an unknown country hides Gemini too.
export function availableProviders(req, env = process.env) {
  const ids = [...new Set(String(env.CALLBACKD_PROVIDERS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
  const country = visitorCountry(req);
  return ids
    .map((id) => [id, providerById(id)])
    .filter(([, p]) => p && env[p.envKey])
    .filter(([, p]) => !p.excludedCountries || (country && !p.excludedCountries.has(country)))
    .map(([id, p]) => ({ id, label: p.label, name: p.name, model: env[p.envModel] || p.model, dataNote: p.dataNote, trains: p.trains }));
}

// The models that an eval may pick while the eval window is open (the manager's decision #322). Only these ids are
// accepted, each under its own provider; any other model in a request is ignored.
export const EVAL_MODELS = {
  groq: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant", "qwen/qwen3.8-27b"],
  gemini: ["gemini-2.5-flash-lite", "gemini-3.5-flash-lite"],
  openrouter: [
    "baidu/ernie-5.5-flash-preview:free", "liquid/lfm-3-1.7b:free", "particle-ai/particle-1:free", "recursive/flint-v1.0:free",
    "nvidia/nemotron-3.5-super-vl:free", "google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it:free",
  ],
};

// The eval window is open while now is before CALLBACKD_EVAL_UNTIL (an ISO time). Unset or unreadable: closed.
// A time more than EVAL_WINDOW_MAX_MS ahead also counts as closed, so a typo (a year too far) opens nothing.
export const EVAL_WINDOW_MAX_MS = 24 * 3600 * 1000;
export function evalWindowOpen(env = process.env, now = Date.now()) {
  const until = Date.parse(String(env.CALLBACKD_EVAL_UNTIL || ""));
  return Number.isFinite(until) && now < until && until - now <= EVAL_WINDOW_MAX_MS;
}

// While the window is open, a request may name a provider and one of its EVAL_MODELS. The provider needs its key on
// the server, and the country rule still applies, but it need not be on CALLBACKD_PROVIDERS. Otherwise null.
// A provider id from a request, looked up only among PROVIDERS' own keys: 'constructor', '__proto__', 'toString' and
// any non-string give null, never an inherited property.
export const providerById = (id) => (typeof id === "string" && Object.hasOwn(PROVIDERS, id) ? PROVIDERS[id] : null);

export function evalChoice(req, provider, model, env = process.env, now = Date.now()) {
  if (typeof model !== "string" || !model || !evalWindowOpen(env, now)) return null;
  const p = providerById(provider);
  if (!p || !Object.hasOwn(EVAL_MODELS, provider) || !EVAL_MODELS[provider].includes(model) || !env[p.envKey]) return null;
  const country = visitorCountry(req);
  if (p.excludedCountries && !(country && !p.excludedCountries.has(country))) return null;
  return { id: provider, label: p.label, model, dataNote: p.dataNote };
}

export async function callProvider(id, { system, user }, env = process.env, model = null, timeoutMs = CALL_TIMEOUT_MS) {
  const p = providerById(id);
  if (!p) throw new ProviderError(0, "unknown provider");
  return p.call({ key: env[p.envKey], model: model || env[p.envModel] || p.model, system, user, timeoutMs });
}

// The paid path, as the page names it. Anthropic's Commercial Terms: "Anthropic may not train models on Customer
// Content from Services." (https://www.anthropic.com/legal/commercial-terms, section B).
export const PAID_ROUTE_PROVIDER = { id: "anthropic", name: "Anthropic Claude", trains: false };

// Where a Quick Check without a named provider goes, for this visitor: the paid key first, then the free chain, else
// demo only. Quick Check and GET /api/providers (the fine print) both use this one function, so they cannot differ.
export function quickCheckRoute(req, env = process.env) {
  if (env.ANTHROPIC_API_KEY) return { kind: "paid", providers: [PAID_ROUTE_PROVIDER] };
  const chain = availableProviders(req, env);
  return chain.length ? { kind: "chain", providers: chain } : { kind: "demo", providers: [] };
}
