import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

import { ARRANGEMENTS, CATEGORIES, CHECK_GROUPS, CHECK_STATUSES, SCORES, VERDICTS } from "../src/rubric.js";
import { allowedDomain } from "./demo-sources.js";

const DIR = new URL("../src/demo/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const demos = Object.fromEntries(files.map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, DIR), "utf8"))]));
const resultOf = (d) => (d.result_of ? demos[d.result_of].result : d.result);
const ids = (list) => list.map((x) => x.id);

const EXPECTED_VERDICT = {
  "d1-quick-legitimate": "likely_legitimate",
  "d2-quick-scrutiny": "needs_scrutiny",
  "d3-deep-high-risk": "high_risk",
  "d4-prompt-injection": "high_risk",
  "d5-deep-legitimate": "needs_scrutiny",
};

test("every demo has an id, a title, a record of how it was made, and a result", () => {
  assert.ok(files.length >= 10, `only ${files.length} demo files`);
  for (const [id, d] of Object.entries(demos)) {
    assert.equal(d.id, id);
    assert.ok(d.title && d.made?.date && d.made?.method && Array.isArray(d.made.simulated), id);
    assert.ok(resultOf(d), id);
  }
});

test("every result follows the rubric", () => {
  for (const [id, d] of Object.entries(demos)) {
    const r = resultOf(d);
    assert.ok(ids(VERDICTS).includes(r.overall_verdict), `${id} verdict`);
    assert.ok(ids(ARRANGEMENTS).includes(r.work_arrangement), `${id} arrangement`);
    assert.deepEqual(Object.keys(r.categories).sort(), ids(CATEGORIES).sort(), `${id} categories`);
    for (const c of Object.values(r.categories)) assert.ok(ids(SCORES).includes(c.score), `${id} score`);
    if (r.mode === "deep_research") {
      assert.equal(r.checks.length, CHECK_GROUPS.flatMap((g) => g.signals).length, `${id} checks`);
      for (const c of r.checks) assert.ok(ids(CHECK_STATUSES).includes(c.status), `${id} check status`);
      assert.ok(Array.isArray(r.research_trail) && Array.isArray(r.queries), `${id} trail`);
    }
  }
});

test("each demo posting gets the verdict that it targets", () => {
  for (const [id, verdict] of Object.entries(EXPECTED_VERDICT)) assert.equal(resultOf(demos[id]).overall_verdict, verdict, id);
});

test("the prompt-injection demo reports the injection", () => {
  const text = JSON.stringify(demos["d4-prompt-injection"].result.key_findings);
  assert.match(text, /analy[sz]er|instruction|inject/i);
});

test("the demos cover all four work arrangements", () => {
  const seen = new Set(Object.values(demos).map((d) => resultOf(d).work_arrangement));
  assert.deepEqual([...seen].sort(), ids(ARRANGEMENTS).sort());
});

test("simulated lookups are marked, and D5 says why research changed the Quick Check result", () => {
  assert.ok(demos["d5-deep-legitimate"].made.simulated.length > 0);
  assert.match(demos["d5-deep-legitimate"].note, /Quick Check/);
  for (const [id, d] of Object.entries(demos)) if (!["d5-deep-legitimate", "d7-url-input"].includes(id)) assert.deepEqual(d.made.simulated, [], id);
});

test("the demo data names no workflow file, and has no real domain outside the allowlist, no real email, and no phone number", () => {
  for (const [id, d] of Object.entries(demos)) {
    const text = JSON.stringify(d);
    assert.doesNotMatch(text, /project\/|claude -p|headless|\.mjs/i, `${id}: workflow detail`);
    for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) assert.ok(allowedDomain(m[1]), `${id}: ${m[1]}`);
    for (const m of text.matchAll(/(?<![\w@.-])((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24})(?![\w-])/gi)) assert.ok(allowedDomain(m[1]), `${id}: ${m[1]}`);
    for (const m of text.matchAll(/[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g)) assert.ok(m[1].endsWith(".example"), `${id}: email at ${m[1]}`);
    assert.doesNotMatch(text, /\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/, `${id}: phone number`);
  }
});
