// The free model providers that Quick Check can use instead of the paid key (the owner's decision, 2026-11-29).
// A provider is offered only when its key is set on the server AND it is on CALLBACKD_PROVIDERS, so it goes live only
// after its quality eval passes. Keys never leave the server.

// EEA (EU 27, Iceland, Liechtenstein, Norway), the UK, and Switzerland: the Gemini free tier may not serve them.
export const NO_GEMINI_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
]);

const openAiCompatible = (endpoint, extraHeaders = {}) => async ({ key, model, system, user }) => {
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...extraHeaders },
    body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }], response_format: { type: "json_object" } }),
    signal: AbortSignal.timeout(55000),
  });
  if (!resp.ok) throw new Error(`provider answered ${resp.status}`);
  const data = await resp.json();
  return data.choices?.[0]?.message?.content || "";
};

export const PROVIDERS = {
  groq: {
    label: "Groq",
    envKey: "GROQ_API_KEY",
    envModel: "GROQ_MODEL",
    model: "openai/gpt-oss-120b",
    dataNote: "Groq does not use your posting to train models.",
    trains: false,
    call: openAiCompatible("https://api.groq.com/openai/v1/chat/completions"),
  },
  openrouter: {
    label: "OpenRouter (free model)",
    envKey: "OPENROUTER_API_KEY",
    envModel: "OPENROUTER_MODEL",
    model: "nvidia/nemotron-3.5-super-vl:free",
    dataNote: "Your posting may be used to train this provider's models.",
    trains: true,
    call: openAiCompatible("https://openrouter.ai/api/v1/chat/completions", { "X-Title": "callbackd" }),
  },
  gemini: {
    label: "Gemini (free tier)",
    envKey: "GEMINI_API_KEY",
    envModel: "GEMINI_MODEL",
    model: "gemini-3.5-flash-lite",
    dataNote: "Your posting may be used to train this provider's models.",
    trains: true,
    excludedCountries: NO_GEMINI_COUNTRIES,
    call: async ({ key, model, system, user }) => {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(55000),
      });
      if (!resp.ok) throw new Error(`provider answered ${resp.status}`);
      const data = await resp.json();
      return data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    },
  },
};

// The visitor's country from Vercel's request header; "" when unknown.
export const visitorCountry = (req) => String(req.headers?.["x-vercel-ip-country"] || "").toUpperCase();

// The providers that this visitor may use, in a fixed order. An unknown country hides Gemini too.
export function availableProviders(req, env = process.env) {
  const allowed = new Set(String(env.CALLBACKD_PROVIDERS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
  const country = visitorCountry(req);
  return Object.entries(PROVIDERS)
    .filter(([id, p]) => allowed.has(id) && env[p.envKey])
    .filter(([, p]) => !p.excludedCountries || (country && !p.excludedCountries.has(country)))
    .map(([id, p]) => ({ id, label: p.label, model: env[p.envModel] || p.model, dataNote: p.dataNote }));
}

export async function callProvider(id, { system, user }, env = process.env) {
  const p = PROVIDERS[id];
  return p.call({ key: env[p.envKey], model: env[p.envModel] || p.model, system, user });
}
