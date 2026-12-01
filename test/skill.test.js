import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

import { skillFiles } from "../scripts/skill-files.mjs";
import { COLORS } from "../src/rubric.js";

const ROOT = new URL("../skill/callbackd/", import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

test("the skill's reference files equal the files generated from the website's rubric and prompts", () => {
  for (const [path, text] of Object.entries(skillFiles())) assert.equal(read(path), text, `${path} is stale: run node scripts/build-skill-refs.mjs`);
});

test("SKILL.md has a valid name and a description under 200 characters", () => {
  const head = read("SKILL.md").match(/^---\n([\s\S]*?)\n---\n/)[1];
  const name = head.match(/^name: (.*)$/m)[1];
  const description = head.match(/^description: (.*)$/m)[1];
  assert.match(name, /^[a-z0-9-]{1,64}$/);
  assert.doesNotMatch(name, /anthropic|claude/);
  assert.ok(description.length > 0 && description.length <= 200, `${description.length} characters`);
});

test("SKILL.md points to every reference file", () => {
  const skill = read("SKILL.md");
  for (const path of Object.keys(skillFiles())) assert.ok(skill.includes(path), path);
});

// Three guards, and a skill file must pass all of them:
// 1. MAIN_GUARD is the guard as it was on main (PR #16), kept word for word, so this check never catches less.
// 2. KEY_MENTION is the allowlist: the only sentence about a key is "It needs no API key"; any other mention of an
//    API key, a key (except "key findings"), a token, a console, credentials, or a *_API_KEY variable fails.
// 3. SECRET_VARIABLE catches any upper-case variable name with KEY, TOKEN, SECRET, or AUTH in it.
const ALLOWED_KEY_SENTENCE = "It needs no API key";
const MAIN_GUARD = /\b(api[\s_-]?keys?|apikey|access[\s_-]?tokens?|secret[\s_-]?keys?|bearer|credentials?|passwords?|(?:anthropic|claude|console|your|own)[\s_-]+(?:api[\s_-]+)?(?:key|token)s?)\b|sk-ant-|ANTHROPIC_/i;
const KEY_MENTION = /api[\s_-]*keys?|apikey|_API_KEY|\btokens?\b|\bconsoles?\b|credential|password|\bsecret|\bbearer\b|sk-ant-|\bkeys?\b(?![\s_]findings)/i;
const SECRET_VARIABLE = /\b(?=[A-Z0-9_]*_)[A-Z0-9_]*(?:KEY|TOKEN|SECRET|AUTH)[A-Z0-9_]*\b|\b[A-Z0-9]*(?:APIKEY|AUTHTOKEN|SECRETKEY)\b/;
// Script files print with console.log, console.error, or console.warn; that code is not a request for a key.
// Only files under scripts/ get this exception.
const withoutScriptConsole = (text) => text.replace(/\bconsole\.(?:log|error|warn)\(/g, "");
// The files of a skill folder that fail the key guard. The scripts/ exception is decided on the path relative to the
// skill folder, never on the absolute path.
const keyViolations = (root) => walk(root).filter((file) => {
  const text = readFileSync(file, "utf8");
  const inScripts = relative(root, file).split(sep)[0] === "scripts";
  return asksForKey(inScripts ? withoutScriptConsole(text) : text);
});
const asksForKey = (text) => {
  const rest = text.split(ALLOWED_KEY_SENTENCE).join("");
  return MAIN_GUARD.test(rest) || KEY_MENTION.test(rest) || SECRET_VARIABLE.test(rest);
};

// The phrasings that main's test used, word for word: the guard must keep catching each of them.
const MAIN_PHRASES = ["Get an API key", "Enter your api-key here.", "Paste your Anthropic key.", "Set ANTHROPIC_API_KEY first.", "Add your own key from the console.", "Provide an access token.", "You need credentials for this.", "Use your Claude API key.", "Copy the key sk-ant-abc into the file."];
const NEW_PHRASES = [
  "Set OPENAI_API_KEY", "the key from the Anthropic console", "a key at console.anthropic.com", "Provide a token", "Keys go in a .env file.",
  "Set ANTHROPIC_AUTH_TOKEN.", "Export ANTHROPIC_KEY.", "Add CLAUDE_KEY to your shell.", "Set GROQ_API_KEY.", "MY_SECRET=abc", "Send the AUTH_HEADER.", "Set APIKEY.",
];

test("the skill holds no API key and asks for none", () => {
  assert.deepEqual(keyViolations(ROOT), []);
});

test("the console exception depends on the path inside the skill, not on where the repository is", () => {
  const base = mkdtempSync(join(tmpdir(), "callbackd-keys-"));
  try {
    const skill = join(base, "scripts", "repo", "skill", "callbackd");
    mkdirSync(join(skill, "scripts"), { recursive: true });
    writeFileSync(join(skill, "SKILL.md"), "# callbackd\n");
    writeFileSync(join(skill, "scripts", "tool.mjs"), 'console.log("ok");\n');
    assert.deepEqual(keyViolations(skill), [], "console.log in the skill's own scripts/ passes");
    writeFileSync(join(skill, "SKILL.md"), '# callbackd\nRun console.log("x") first.\n');
    assert.deepEqual(keyViolations(skill), [join(skill, "SKILL.md")], "SKILL.md under a parent folder named scripts gets no exception");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("the key check catches main's phrasings and the new ones", () => {
  for (const phrase of [...MAIN_PHRASES, ...NEW_PHRASES]) assert.equal(asksForKey(`# callbackd\n${phrase}\n`), true, phrase);
  assert.equal(asksForKey(`${ALLOWED_KEY_SENTENCE}: your own Claude plan runs it. List the key findings and key_findings. SECURITY: JSON only.`), false);
  assert.equal(asksForKey("Open the console and copy it."), true);
  assert.equal(asksForKey("console.log(x)"), true, "SKILL.md and reference files get no console exception");
  assert.equal(asksForKey(withoutScriptConsole("console.log(x); console.error(y); console.warn(z);")), false, "a script's output calls pass");
});

const TAILWIND = { "emerald-500": "#10b981", "amber-500": "#f59e0b", "rose-500": "#f43f5e", "zinc-300": "#d4d4d8" };


function pageMap(name) {
  const src = readFileSync(new URL("../src/components/Results.jsx", import.meta.url), "utf8");
  const start = src.indexOf(`const ${name} = {`);
  assert.ok(start >= 0, `${name} not found in Results.jsx`);
  const block = src.slice(start, src.indexOf("\n};", start));
  return Object.fromEntries([...block.matchAll(/(\w+): \{([^}]*)\}/g)].map(([, key, body]) => [key, body]));
}

test("the page's real verdict, score, and check colors equal the skill's colors, tints included", () => {
  const HUE = { green: "emerald", amber: "amber", red: "rose", gray: "zinc" };
  for (const [map, solidField] of [["HERO_COLORS", "iconBg"], ["SCORE_COLORS", "dot"], ["CHECK_COLORS", "dot"]]) {
    const entries = pageMap(map);
    assert.ok(Object.keys(entries).length > 0, map);
    for (const [name, body] of Object.entries(entries)) {
      const solid = body.match(new RegExp(`${solidField}: "bg-([a-z]+-\\d+)`))?.[1];
      assert.ok(solid in TAILWIND, `${map}.${name}: unknown solid color class ${solid}`);
      assert.equal(TAILWIND[solid], COLORS[name], `${map}.${name}: the page shows ${solid}, the skill ${COLORS[name]}`);
      for (const [, hue] of body.matchAll(/\b(?:bg|text|border|border-l|from|to)-([a-z]+)-\d+/g)) {
        assert.equal(hue, HUE[name], `${map}.${name}: a tint uses ${hue}, the skill's ${name} is ${HUE[name]}`);
      }
    }
  }
});

test("the skill does Deep Research only, and points to the website for a quick check (#304)", async () => {
  const { skillFiles } = await import("../scripts/skill-files.mjs");
  const { readFileSync, existsSync } = await import("node:fs");
  assert.deepEqual(Object.keys(skillFiles()).sort(), ["reference/deep-research.md", "reference/report-template.html", "reference/rubric.md"]);
  assert.equal(existsSync(new URL("../skill/callbackd/reference/quick-check.md", import.meta.url)), false);
  const skill = readFileSync(new URL("../skill/callbackd/SKILL.md", import.meta.url), "utf8");
  assert.ok(!skill.includes("quick-check.md"), "SKILL.md names no Quick Check file");
  assert.match(skill, /^description: Deep Research/m);
  assert.match(skill, /If you cannot, say that this skill needs web search, and point to the website's Quick Check, https:\/\/callbackd\.jamesventura\.dev\./);
});

test("the Other models prompt is generated from the rubric and the website's Deep Research prompts, and has not drifted", async () => {
  const { otherModelsPrompt } = await import("../scripts/skill-files.mjs");
  const deep = await import("../api/deepresearch.js");
  const { CATEGORIES, VERDICTS } = await import("../src/rubric.js");
  const onDisk = readFileSync(new URL("../public/callbackd-prompt.md", import.meta.url), "utf8");
  assert.equal(onDisk, otherModelsPrompt(), "public/callbackd-prompt.md is out of date: run node scripts/build-skill-refs.mjs");
  // The prompt rewrites the website's "JSON only" sentences (#406); every other part of the system prompt is word for word.
  const jsonOnly = "Always respond in valid JSON matching the exact schema provided. No markdown, no explanation outside the JSON.";
  assert.ok(deep.SYSTEM_PROMPT.includes(jsonOnly));
  for (const piece of deep.SYSTEM_PROMPT.split(jsonOnly)) assert.ok(onDisk.includes(piece), "the website's Deep Research system prompt");
  for (const c of CATEGORIES) assert.ok(onDisk.includes(`\`${c.id}\``), c.id);
  for (const v of VERDICTS) assert.ok(onDisk.includes(`\`${v.id}\``), v.id);
  const page = readFileSync(new URL("../src/SkillPage.jsx", import.meta.url), "utf8");
  assert.match(page, /prompt: "\/callbackd-prompt\.md"/);
  assert.match(page, /<CopyPrompt url=\{LINKS\.prompt\} \/>/);
  const copy = readFileSync(new URL("../src/components/CopyPrompt.jsx", import.meta.url), "utf8");
  assert.match(copy, /href=\{url\} download/);
  assert.ok(!copy.includes("SYSTEM_PROMPT") && copy.length < 8000, "the page fetches the prompt; it has no copy of its text");
});

test("Open in Claude names the public prompt at this version's tag, and holds nothing of the visitor (#486)", async () => {
  const { claudeLink, promptSource } = await import("../src/claudeLink.js");
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(promptSource(version), `https://raw.githubusercontent.com/0xC0000094/callbackd/v${version}/public/callbackd-prompt.md`);
  assert.ok(existsSync(new URL("../public/callbackd-prompt.md", import.meta.url)), "the public repository is app/, so the file is at public/");
  const link = new URL(claudeLink(version));
  assert.equal(link.origin + link.pathname, "https://claude.ai/new");
  assert.deepEqual([...link.searchParams.keys()], ["q"]);
  assert.equal(link.searchParams.get("q"), `Read ${promptSource(version)} and run its callbackd Deep Research check, with web search, on this job posting:\n\n[Paste the job posting here]`);
  assert.equal(link.hash, "");
  assert.match(readFileSync(new URL("../vite.config.js", import.meta.url), "utf8"), /__APP_VERSION__/);
});

test("SKILL.md: in Claude Code the report is always saved with its path; without a file it says so and gives the HTML (#426)", () => {
  const skill = readFileSync(new URL("../skill/callbackd/SKILL.md", import.meta.url), "utf8");
  assert.match(skill, /first run `pwd` and note the folder: the user's starting folder/);
  assert.match(skill, /node scripts\/fill-report\.mjs --out "<the starting folder>"/);
  assert.match(skill, /On claude\.ai and in Cowork, run it without `--out` and the file name: it prints the filled report/);
  assert.doesNotMatch(skill, /temporary folder/);
  assert.match(skill, /In Claude Code: always save it as `<name>\.html` in the user's starting folder, and give the user its full path in one piece/);
  assert.match(skill, /If you cannot save a file, say so plainly, and give the filled report as one ```html code block/);
});
