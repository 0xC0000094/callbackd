// Builds the reference files of the callbackd skill from the website's own prompts and rubric,
// so the skill and the website use one rubric. Write them with: node scripts/build-skill-refs.mjs
import { ARRANGEMENTS, CATEGORIES, CHECK_GROUPS, CHECK_STATUSES, COLORS, SCORES, VERDICTS } from "../src/rubric.js";
import * as quick from "../api/quickcheck.js";
import * as deep from "../api/deepresearch.js";
import { readFileSync } from "node:fs";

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

export const REPORT_RUBRIC = {
  categories: CATEGORIES.map(({ id, label }) => ({ id, label })),
  scores: SCORES, verdicts: VERDICTS, arrangements: ARRANGEMENTS, colors: COLORS,
  checkGroups: CHECK_GROUPS.map(({ group }) => ({ group })), checkStatuses: CHECK_STATUSES,
};

function reportTemplate() {
  const renderer = readFileSync(new URL("./report-renderer.js", import.meta.url), "utf8");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>callbackd report</title>
<style>
body{margin:0;background:#fafafa;color:#18181b;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:24px 16px 48px}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e4e4e7;padding-bottom:12px;margin-bottom:20px}
.brand{font-weight:700;font-size:20px}.mode{font-size:12px;text-transform:uppercase;letter-spacing:.05em;background:#f4f4f5;color:#52525b;padding:4px 8px;border-radius:6px}
h1{font-size:20px;margin:0 0 16px}h2{font-size:15px;margin:0 0 10px}h3{font-size:13px;margin:14px 0 6px;color:#3f3f46}
.hero,.card{background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:18px;margin-bottom:16px}
.hero{display:flex;gap:14px;border-width:2px}.icon{flex:none;width:44px;height:44px;border-radius:50%;color:#fff;font-weight:700;font-size:22px;display:flex;align-items:center;justify-content:center}
.label{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#71717a}.verdict,.big{font-size:24px;font-weight:700}
.counts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}.count{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:10px;text-align:center}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:middle}
table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:8px 6px;border-top:1px solid #f4f4f5;font-size:14px}th{font-size:12px;color:#71717a}
.evidence{font-size:13px;color:#52525b;margin-top:4px}.findings,.checks{margin:0;padding-left:18px}.findings li{margin-bottom:6px}.status{font-size:12px;color:#71717a}
footer{margin-top:24px;font-size:12px;color:#a1a1aa;text-align:center}a{color:#0369a1}
@media (max-width:520px){.counts{grid-template-columns:1fr}table,tbody,tr,td{display:block}thead{display:none}td{border:0;padding:2px 0}tr{border-top:1px solid #f4f4f5;padding:8px 0}}
</style>
</head>
<body>
<main id="report"></main>
<script type="application/json" id="callbackd-result">{{RESULT_JSON}}</script>
<script>
const RUBRIC = ${JSON.stringify(REPORT_RUBRIC)};
${renderer}
const result = JSON.parse(document.getElementById("callbackd-result").textContent);
const meta = { date: (result.report && result.report.date) || new Date().toISOString().slice(0, 10), checksRan: result.report && result.report.checks_ran };
document.title = reportTitle(result, meta);
document.getElementById("report").innerHTML = renderReport(result, meta, RUBRIC);
</script>
</body>
</html>
`;
}

export function skillFiles() {
  return {
    "reference/rubric.md": rubric(),
    "reference/quick-check.md": prompts(quick, "Quick Check"),
    "reference/deep-research.md": prompts(deep, "Deep Research"),
    "reference/report-template.html": reportTemplate(),
  };
}
