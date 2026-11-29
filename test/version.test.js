import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("the built page carries the version from package.json", () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const out = mkdtempSync(join(tmpdir(), "callbackd-build-"));
  try {
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--outDir", out, "--emptyOutDir", "--logLevel", "error"], {
      cwd: new URL("..", import.meta.url),
    });
    const assets = join(out, "assets");
    const js = readdirSync(assets)
      .filter((f) => f.endsWith(".js"))
      .map((f) => readFileSync(join(assets, f), "utf8"))
      .join("\n");
    assert.ok(js.includes(JSON.stringify(version)), `the bundle has no ${JSON.stringify(version)}`);
    assert.ok(!js.includes("APP_VERSION"), "the bundle names APP_VERSION: a file uses it without importing src/version.js, or the define is missing");
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
