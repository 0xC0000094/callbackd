const files = import.meta.glob("./*.json", { eager: true, import: "default" });
const byId = Object.fromEntries(Object.values(files).map((d) => [d.id, d]));

const ORDER = [
  "d1-quick-legitimate",
  "d2-quick-scrutiny",
  "d4-prompt-injection",
  "d3-deep-high-risk",
  "d5-deep-legitimate",
  "d6-extension",
  "d7-url-input",
  "d8-hybrid",
  "d8-in-person",
  "d8-unclear",
];

export const DEMOS = ORDER.filter((id) => byId[id]).map((id) => {
  const d = byId[id];
  const result = d.result_of ? byId[d.result_of].result : d.result;
  return { ...d, result, mode: result.mode === "deep_research" ? "deep" : "quick" };
});
