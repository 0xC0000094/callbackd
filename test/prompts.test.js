import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as quick from "../api/quickcheck.js";
import * as deep from "../api/deepresearch.js";

const INPUT = { jobDescription: "Senior Engineer at Example Co. Remote. $150k.", company: "Example Co", title: "Senior Engineer" };
const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

for (const [name, mod] of [["quickcheck", quick], ["deepresearch", deep]]) {
  test(`the ${name} prompts are unchanged`, () => {
    assert.equal(mod.SYSTEM_PROMPT, fixture(`${name}.system.txt`));
    assert.equal(mod.buildUserPrompt(INPUT), fixture(`${name}.user.txt`));
  });
}
