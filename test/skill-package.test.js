import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { skillZip } from "../scripts/package-skill.mjs";

const SKILL = new URL("../skill/callbackd/", import.meta.url).pathname;
const walk = (dir, base = dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f), base) : [join(dir, f).slice(base.length)]));

test("the package holds exactly the skill folder, with callbackd at its root", () => {
  const dir = mkdtempSync(join(tmpdir(), "callbackd-zip-"));
  try {
    const { zip } = skillZip();
    writeFileSync(join(dir, "callbackd-skill.zip"), zip);
    const listing = JSON.parse(execFileSync("python3", ["-c", `
import json, sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
print(json.dumps({n: z.read(n).decode("utf-8") for n in z.namelist()}))`, join(dir, "callbackd-skill.zip")], { encoding: "utf8", maxBuffer: 1 << 24 }));
    const expected = walk(SKILL).sort();
    assert.deepEqual(Object.keys(listing).sort(), expected.map((p) => `callbackd/${p}`));
    for (const p of expected) assert.equal(listing[`callbackd/${p}`], readFileSync(join(SKILL, p), "utf8"), p);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the package is the same bytes on every build", () => {
  assert.ok(skillZip().zip.equals(skillZip().zip));
});
