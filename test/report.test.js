import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";

import { REPORT_RUBRIC } from "../scripts/skill-files.mjs";

const ctx = vm.createContext({ URL, TextEncoder });
vm.runInContext(readFileSync(new URL("../scripts/report-renderer.js", import.meta.url), "utf8"), ctx);
const DIR = new URL("../src/demo/", import.meta.url);
const demos = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, DIR), "utf8"))).filter((d) => d.result);
const render = (result) => ctx.renderReport(result, { date: "2026-11-29", checksRan: "Web search ran." }, REPORT_RUBRIC);

// The report shows colors with the page's Tailwind classes (task #90), not inline hex, so the check is on the classes;
// skill.test.js checks that those classes are the rubric's colors.
const SOLID = { green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-rose-500" };
const EDGE = { green: "border-l-emerald-400", amber: "border-l-amber-400", red: "border-l-rose-400" };

test("every saved result renders all nine categories, the verdict, and the rubric's colors", () => {
  for (const d of demos) {
    const html = render(d.result);
    for (const c of REPORT_RUBRIC.categories) assert.ok(html.includes(c.label), `${d.id}: ${c.label}`);
    const v = REPORT_RUBRIC.verdicts.find((x) => x.id === d.result.overall_verdict);
    assert.ok(html.includes(v.label) && html.includes(`${SOLID[v.color]} text-3xl font-bold">${v.icon}`), `${d.id}: verdict`);
    for (const [id, c] of Object.entries(d.result.categories)) {
      const s = REPORT_RUBRIC.scores.find((x) => x.id === c.score);
      assert.ok(html.includes(`id="cat-${id}" class="scroll-mt-4 bg-white border border-zinc-200 border-l-4 ${EDGE[s.color]}`), `${d.id}: ${id} color`);
    }
    if (d.result.mode === "deep_research") assert.ok(html.includes("Proof of work") && html.includes("Checks that ran"), `${d.id}: checks`);
  }
});

test("the report name is YYYY-MM-DD - job title - company", () => {
  const r = { posting_title: "Data Analyst", posting_company: "Fernhollow Logistics" };
  assert.equal(ctx.reportTitle(r, { date: "2026-11-29" }), "2026-11-29 - Data Analyst - Fernhollow Logistics");
  assert.equal(ctx.reportTitle({}, { date: "2026-11-29" }), "2026-11-29 - Untitled - Unknown");
  const name = (title, company) => ctx.reportTitle({ posting_title: title, posting_company: company }, { date: "2026-11-29" });
  assert.equal(name("Dev/Ops: Lead", "A<B>C"), "2026-11-29 - Dev-Ops Lead - ABC");
  assert.equal(name('"Rockstar" Engineer?!', "O'Brien: Labs | EU"), "2026-11-29 - Rockstar Engineer! - O'Brien Labs EU");
  assert.equal(name("Lead\tEngineer\nRemote", "Co."), "2026-11-29 - Lead Engineer Remote - Co");
  assert.equal(name("a\\b", "c / d"), "2026-11-29 - a-b - c d");
});

test("the report name fits the 255-byte file-name limit and saves, for Japanese and emoji titles", () => {
  const jaTitle = "シニアバックエンドエンジニア（決済基盤チーム、フルリモート可、東京本社または大阪支社、年収八百万円から千二百万円、副業可）".repeat(2).slice(0, 62);
  const jaCompany = ("株式会社" + "ブリンドルコート決済システムズ・ホールディングス".repeat(2)).slice(0, 31);
  const dir = mkdtempSync(join(tmpdir(), "callbackd-names-"));
  try {
    for (const [title, company] of [[jaTitle, jaCompany], ["🚀".repeat(85), "🌟".repeat(65)], ["x".repeat(119) + "🚀", "Co"], ["x".repeat(300), "y".repeat(300)]]) {
      const n = ctx.reportTitle({ posting_title: title, posting_company: company }, { date: "2026-11-29" });
      assert.ok(Buffer.byteLength(`${n}.html`) <= 255, `${Buffer.byteLength(n)} bytes: ${n}`);
      assert.ok(n.isWellFormed(), `a character was cut in half: ${n}`);
      assert.doesNotMatch(n, /[\\/:*?"<>|\u0000-\u001f]/);
      writeFileSync(join(dir, `${n}.html`), "ok");
      assert.equal(readFileSync(join(dir, `${n}.html`), "utf8"), "ok");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("posting text cannot inject markup or a script link into the report", () => {
  const result = structuredClone(demos[0].result);
  result.summary = "<script>alert(1)</script><img src=x onerror=alert(1)>";
  result.mode = "deep_research";
  result.checks = [];
  result.research_trail = [{ topic: "t", summary: "s", queries: [], sources: ["javascript:alert(1)", "https://archive.org/x"] }];
  const html = render(result);
  assert.ok(!html.includes("<script>") && !html.includes("<img"));
  assert.ok(!html.includes("javascript:") && html.includes("https://archive.org/x"));
});

test("the template has one result slot and embeds the renderer", () => {
  const t = readFileSync(new URL("../skill/callbackd/reference/report-template.html", import.meta.url), "utf8");
  assert.equal(t.split("{{RESULT_JSON}}").length, 2);
  assert.ok(t.includes("function renderReport("));
});
