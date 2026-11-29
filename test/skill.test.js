import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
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
