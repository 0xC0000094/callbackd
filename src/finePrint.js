// The fine print under the two modes (the owner's text, #318; the per-provider phrases, #381): which provider runs
// Quick Check, the fallbacks, and how EACH provider uses the posting, wherever it stands in the chain; then the daily
// limits. It is built from the route that this visitor's Quick Check takes (GET /api/providers, quickCheckRoute), so
// it never names a provider that is not on.
const PHRASES = {
  // Anthropic's Commercial Terms, section B: "Anthropic may not train models on Customer Content from Services."
  anthropic: "Anthropic Claude, which does not train its models on the posting",
  // Groq: "does not use your posting to train models" (dataNote in api/_providers.js, project/free-model-facts.md).
  groq: "Groq, which does not train on the posting",
  gemini: "Google Gemini, which may use the posting to improve its models",
  openrouter: "OpenRouter, whose free models may use the posting to improve their models",
};
const phrase = (p) => PHRASES[p.id] ?? p.name;
const either = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")}, or on ${items.at(-1)}`);

export function finePrint(providers) {
  if (!providers.length) return "";
  const [first, ...rest] = providers;
  const parts = [`Quick Check runs on ${phrase(first)}.`];
  if (first.id === "anthropic") return parts.join(" ");
  if (rest.length) parts.push(`If ${first.name} is unavailable, it may run on ${either(rest.map(phrase))}.`);
  parts.push(providers.length > 1 ? "Each has a daily limit." : "It has a daily limit.");
  if (providers.some((p) => p.id === "gemini")) parts.push("Google Gemini is not used in the EEA, the UK, or Switzerland.");
  return parts.join(" ");
}
