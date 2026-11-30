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

test("each platform's install steps cite official help pages (#304)", () => {
  const help = Object.fromEntries([...page.slice(page.indexOf("help: {"), page.indexOf("},", page.indexOf("help: {"))).matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  assert.ok(Object.keys(help).length >= 5);
  for (const url of Object.values(help)) assert.match(url, /^https:\/\/(support\.claude\.com|code\.claude\.com)\//, url);
  const sources = [...page.matchAll(/sources: \[([^\]]*)\]/g)].map((m) => [...m[1].matchAll(/"(\w+)"/g)].map((x) => x[1]));
  assert.equal(sources.length, 3, "claude.ai, Cowork, and Claude Code");
  for (const list of sources) {
    assert.ok(list.length > 0);
    for (const k of list) assert.ok(help[k], `source ${k} is a help link`);
  }
  for (const step of ["Code execution and file creation", "Allow network egress", "Upload a skill", "Web search", "/skills", "/reload-skills", "~/.claude/skills"]) {
    assert.ok(page.includes(step), step);
  }
  assert.equal([...page.matchAll(/^\s+update: "/gm)].length, 3, "each platform says how to update");
  // The owner's direction (#374): the skill is free; without skills, the prompt. Cowork gets one factual note,
  // from the official page: "Cowork is available to paid Claude plans (Pro, Max, Ultra, Team, Enterprise) only."
  assert.ok(page.includes("The callbackd skill is free to download. Can't use skills, or you use another AI assistant?"));
  assert.equal(LINKS.otherModels, "#other-models");
  assert.match(page, /<section id="other-models"/);
  const cowork = page.slice(page.indexOf('id: "cowork"'), page.indexOf('id: "claude-code"'));
  assert.match(cowork, /needs: "Cowork is available on paid Claude plans\./);
  const claudeAi = page.slice(page.indexOf('id: "claude-ai"'), page.indexOf('id: "cowork"'));
  assert.match(claudeAi, /needs: "",/, "no plan warning for claude.ai");
});
