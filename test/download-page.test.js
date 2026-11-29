import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/SkillPage.jsx", import.meta.url), "utf8");
const LINKS = Object.fromEntries([...page.matchAll(/^\s+(\w+): "([^"]+)",$/gm)].map((m) => [m[1], m[2]]));

test("the download page links to the public Release, the repository, and back to the site", () => {
  assert.equal(LINKS.download, "https://github.com/0xC0000094/callbackd/releases/latest/download/callbackd-skill.zip");
  assert.equal(LINKS.release, "https://github.com/0xC0000094/callbackd/releases/latest");
  assert.equal(LINKS.repo, "https://github.com/0xC0000094/callbackd");
  assert.equal(LINKS.home, "/");
  for (const m of page.matchAll(/href=\{?"?([^"}\s]+)/g)) {
    const href = m[1];
    assert.ok(href.startsWith("LINKS.") || href === "/", `every link goes through LINKS: ${href}`);
  }
});

test("the page names the package that the build makes", () => {
  const packager = readFileSync(new URL("../scripts/package-skill.mjs", import.meta.url), "utf8");
  const name = LINKS.download.split("/").pop();
  assert.ok(packager.includes(`"${name}"`), "package-skill.mjs writes the file that the page links to");
});

test("the site links to the download page, and the README links to both", () => {
  assert.match(readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8"), /href="\/skill"/);
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.ok(readme.includes("https://callbackd.jamesventura.dev/skill"));
  assert.ok(readme.includes(LINKS.release));
});

test("the build has the download page", () => {
  const config = readFileSync(new URL("../vite.config.js", import.meta.url), "utf8");
  assert.match(config, /skill: new URL\("\.\/skill\.html"/);
  assert.equal(JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")).cleanUrls, true);
});
