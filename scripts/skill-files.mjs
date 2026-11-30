// Builds the reference files of the callbackd skill from the website's own prompts and rubric,
// so the skill and the website use one rubric. Write them with: node scripts/build-skill-refs.mjs
import { ARRANGEMENTS, CATEGORIES, CHECK_GROUPS, CHECK_STATUSES, COLORS, SCORES, VERDICTS } from "../src/rubric.js";
import * as deep from "../api/deepresearch.js";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const PLACEHOLDER = { jobDescription: "{{POSTING_TEXT}}", company: "{{COMPANY}}", title: "{{TITLE}}" };
const GENERATED = "<!-- Generated from app/src/rubric.js and app/api/ by app/scripts/build-skill-refs.mjs. Do not edit. -->\n\n";

const fence = (text) => "````text\n" + text + "\n````\n";

function rubric() {
  const rows = (list, cols) => list.map((x) => `| ${cols.map((c) => c(x)).join(" | ")} |`).join("\n");
  return `${GENERATED}# The callbackd rubric

## Categories

| # | Id | Label | Short label | What it asks |
|---|---|---|---|---|
${CATEGORIES.map((c, i) => `| ${i + 1} | \`${c.id}\` | ${c.label} | ${c.short} | ${c.quick} |`).join("\n")}

## Scores

| Id | Label | Color |
|---|---|---|
${rows(SCORES, [(s) => `\`${s.id}\``, (s) => s.label, (s) => `${s.color} (${COLORS[s.color]})`])}

## Overall verdicts

| Id | Label | Icon | Color |
|---|---|---|---|
${rows(VERDICTS, [(v) => `\`${v.id}\``, (v) => v.label, (v) => v.icon, (v) => `${v.color} (${COLORS[v.color]})`])}

## Work arrangements

| Id | Label |
|---|---|
${rows(ARRANGEMENTS, [(a) => `\`${a.id}\``, (a) => a.label])}

## Deep Research checks

| Group | Signal | Lookup |
|---|---|---|
${CHECK_GROUPS.flatMap((g) => g.signals.map((s) => `| ${g.group} | ${s.name} | ${s.tool ? `\`${s.tool}\`` : "web search"} |`)).join("\n")}

Check statuses:

| Id | Label | Color |
|---|---|---|
${rows(CHECK_STATUSES, [(s) => `\`${s.id}\``, (s) => s.label, (s) => `${s.color} (${COLORS[s.color]})`])}
`;
}

function prompts(mod, name) {
  return `${GENERATED}# ${name}: the website's exact instructions

Use these instructions as written. Replace {{POSTING_TEXT}}, {{COMPANY}}, and {{TITLE}} with the posting; use "Unknown" and "Untitled" when the company or title is not known.

## System instructions

${fence(mod.SYSTEM_PROMPT)}
## Task

${fence(mod.buildUserPrompt(PLACEHOLDER))}`;
}

// The website's prompts ask for JSON and nothing else; the Other models prompt asks for a short summary and then the
// report page, so these sentences are rewritten for it. A sentence that is no longer in the prompts stops the build.
const JSON_ONLY = [
  ["Always respond in valid JSON matching the exact schema provided. No markdown, no explanation outside the JSON.", "Build the result as valid JSON matching the exact schema provided."],
  ["Return ONLY valid JSON matching this exact schema:", "Build the result as valid JSON matching this exact schema:"],
  ["key_findings should contain 4 to 7 of the most salient signals across all categories. No markdown, no explanation outside the JSON.", "key_findings should contain 4 to 7 of the most salient signals across all categories."],
];
export function forReportPage(...texts) {
  for (const [from] of JSON_ONLY) if (!texts.some((t) => t.includes(from))) throw new Error(`the Deep Research prompts no longer say: ${from}`);
  return texts.map((t) => JSON_ONLY.reduce((out, [from, to]) => out.split(from).join(to), t));
}

// The "Other models" prompt (task #79, #304): the website's Deep Research as one prompt for ChatGPT and other
// assistants without skills. It is built from the same rubric, prompts, and report template, so it cannot drift.
// Four backticks, so the renderer's own backticks cannot end the template's fence.
const FENCE = "````";

export function otherModelsPrompt() {
  const bullets = (list) => list.map((x) => `- ${x}`).join("\n");
  const [system, task] = forReportPage(deep.SYSTEM_PROMPT, deep.buildUserPrompt(PLACEHOLDER));
  return `${GENERATED}# callbackd Deep Research: one prompt for any AI assistant

Use this when you cannot use the callbackd skill, or you use another AI assistant (ChatGPT, Gemini, Copilot, and others). It is the same check as the callbackd website's Deep Research: https://callbackd.jamesventura.dev.

How to use it:
1. Turn on web search in your assistant, if it has it.
2. Copy everything from "Instructions" to the end, into a new chat.
3. Paste the job posting where it says {{POSTING_TEXT}}. Put the company and the job title in place of {{COMPANY}} and {{TITLE}}, or "Unknown" and "Untitled". Leave {{RESULT_JSON}} as it is: the assistant fills it.

## Instructions

Your assistant may not have the three lookup tools named below (lookup_domain_registration, lookup_wayback_history, fetch_url_headers). Then use web search for the same facts, or mark those checks as not checked. Never invent a domain age, a date, a name, or a number.

Do the research and build the JSON result that the task describes. Your answer has two parts, in this order, and nothing else:
1. A short summary for a person: the overall verdict, the work arrangement, and the two or three findings that matter most.
2. The report page: the report template below, filled with the JSON result. Add a \`report\` field to the JSON first: \`"report": { "date": "<today as YYYY-MM-DD>", "checks_ran": "<one sentence on which checks ran and which could not run>" }\`. Write every \`<\` in the JSON as \`\\u003c\`, replace \`{{RESULT_JSON}}\` in the template with the JSON, and change nothing else in the template. Give the page as an HTML artifact on claude.ai; as a canvas or an HTML preview if you have one; otherwise as one \`\`\`html code block that the user saves as a .html file and opens in a browser.

The nine categories, each scored ${SCORES.map((s) => s.id).join(", ")}:
${bullets(CATEGORIES.map((c) => `${c.label} (\`${c.id}\`): ${c.quick}`))}

The verdicts: ${VERDICTS.map((v) => `\`${v.id}\``).join(", ")}. The work arrangements: ${ARRANGEMENTS.map((a) => `\`${a.id}\``).join(", ")}.

### System instructions

${fence(system)}
### Task

${fence(task)}
### Report template

${FENCE}html\n${reportTemplate()}${FENCE}\n`;
}

export const REPORT_RUBRIC = {
  categories: CATEGORIES.map(({ id, label, short }) => ({ id, label, short })),
  scores: SCORES.map(({ id, label, color }) => ({ id, label, color })), verdicts: VERDICTS, arrangements: ARRANGEMENTS,
  checkGroups: CHECK_GROUPS.map(({ group }) => ({ group })), checkStatuses: CHECK_STATUSES,
};

const APP = new URL("../", import.meta.url);
const RENDERER = new URL("./report-renderer.js", import.meta.url);

// The report's CSS is the site's own Tailwind build (app/tailwind.config.js) with the renderer as its only content,
// so the report gets exactly the page's styles for the classes it uses. Three settings only make the output smaller,
// with the same look: colors without the unused opacity variables, the --tw-* defaults only on the classes that need
// them, and no .filter class for the word "filter" in the renderer's code.
export function reportCss(html) {
  const dir = mkdtempSync(join(tmpdir(), "callbackd-css-"));
  try {
    const config = join(dir, "tailwind.config.mjs");
    writeFileSync(config, `import site from ${JSON.stringify(new URL("tailwind.config.js", APP).href)};
export default { ...site, blocklist: ["filter"], experimental: { optimizeUniversalDefaults: true }, corePlugins: { ...site.corePlugins, backgroundOpacity: false, textOpacity: false, borderOpacity: false } };
`);
    const cli = createRequire(import.meta.url).resolve("tailwindcss/lib/cli.js");
    const css = execFileSync(process.execPath, [cli, "-c", config, "--content", fileURLToPath(RENDERER), "--minify"], { cwd: fileURLToPath(APP), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return purgeBase(css, html);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Preflight styles every element; the report keeps the rules for the elements its HTML has (and the universal ones),
// and no comments.
function purgeBase(css, html) {
  const tags = new Set([...html.matchAll(/<([a-z][a-z0-9]*)/g)].map((m) => m[1]));
  const keep = (sel) => /[.*]|^:(?:after|before)$|^::backdrop$/.test(sel) || [...sel.matchAll(/(?:^|[\s>+~(,])([a-z][a-z0-9]*)/g)].some((m) => tags.has(m[1]));
  const root = postcss.parse(css);
  root.walkComments((c) => c.remove());
  root.walkRules((rule) => {
    const kept = rule.selectors.filter(keep);
    if (kept.length) rule.selector = kept.join(",");
    else rule.remove();
  });
  return root.toString();
}

const minifySvg = (svg) => svg.replace(/\s+/g, " ").replace(/>\s+</g, "><").replace(/\s*\/>/g, "/>").replace(/\s*=\s*/g, "=").trim();

// Compiling the CSS takes about a second, and the skill and the prompt both need the template.
let template;
function reportTemplate() {
  return (template ??= buildTemplate());
}

function buildTemplate() {
  const renderer = readFileSync(RENDERER, "utf8").replace(/^\s*\/\/.*\n/gm, "").replace(/^ +/gm, "").replace(/\n{2,}/g, "\n");
  const brand = {
    logo: minifySvg(readFileSync(new URL("public/favicon.svg", APP), "utf8")).replace("<svg ", '<svg width="28" height="28" '),
    version: JSON.parse(readFileSync(new URL("package.json", APP), "utf8")).version,
  };
  const page = (css) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="author" content="James Ventura">
<title>callbackd report</title>
<style>${css}</style>
</head>
<body>
<div id="report"></div>
<script type="application/json" id="callbackd-result">{{RESULT_JSON}}</script>
<script>
const RUBRIC=${JSON.stringify(REPORT_RUBRIC)};
const BRAND=${JSON.stringify(brand)};
${renderer}const result=JSON.parse(document.getElementById("callbackd-result").textContent);
const meta={...BRAND,date:(result.report&&result.report.date)||new Date().toISOString().slice(0,10),checksRan:result.report&&result.report.checks_ran};
document.title=reportTitle(result,meta);
document.getElementById("report").innerHTML=renderReport(result,meta,RUBRIC);
</script>
</body>
</html>
`;
  return page(reportCss(page("") + brand.logo));
}

export function skillFiles() {
  return {
    "reference/rubric.md": rubric(),
    "reference/deep-research.md": prompts(deep, "Deep Research"),
    "reference/report-template.html": reportTemplate(),
  };
}
