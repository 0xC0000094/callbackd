import { test } from "node:test";
import assert from "node:assert/strict";

import { ARRANGEMENTS, CATEGORIES, CHECK_GROUPS, VERDICTS } from "../src/rubric.js";
import * as quick from "../api/quickcheck.js";
import * as deep from "../api/deepresearch.js";

const INPUT = { jobDescription: "x".repeat(200), company: "Example Co", title: "Role" };

test("the rubric has nine unique categories and 16 checks in 4 groups", () => {
  assert.equal(new Set(CATEGORIES.map((c) => c.id)).size, 9);
  assert.equal(CHECK_GROUPS.length, 4);
  assert.equal(CHECK_GROUPS.flatMap((g) => g.signals).length, 16);
});

for (const [name, mod] of [["quickcheck", quick], ["deepresearch", deep]]) {
  test(`the ${name} prompt names every category, verdict, and work arrangement of the rubric`, () => {
    const text = mod.buildUserPrompt(INPUT);
    for (const item of [...CATEGORIES, ...VERDICTS, ...ARRANGEMENTS]) assert.ok(text.includes(`"${item.id}"`), item.id);
  });
}
