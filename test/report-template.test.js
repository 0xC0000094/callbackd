// The report template's look, size, branding, and the two ways it is filled: fill-report.mjs and the Other models
// prompt (task #90, decisions #401 and #406).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

import { skillZip } from "../scripts/package-skill.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const TEMPLATE = read("../skill/callbackd/reference/report-template.html");
const RENDERER = read("../scripts/report-renderer.js");
const PAGE = read("../src/components/Results.jsx");
const PROMPT = read("../public/callbackd-prompt.md");
const FILL = new URL("../skill/callbackd/scripts/fill-report.mjs", import.meta.url).pathname;

test("the report template is 30 KB or less (a model may retype it)", () => {
  const bytes = Buffer.byteLength(TEMPLATE);
  console.log(`report-template.html: ${bytes} bytes`);
  assert.ok(bytes <= 30 * 1024, `${bytes} bytes`);
});

test("the template is self-contained: inline CSS and script, no comments, no outside files", () => {
  assert.doesNotMatch(TEMPLATE, /<link|<script[^>]*\ssrc=|@import|url\(|<!--|\/\*/);
  const css = TEMPLATE.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.ok(css.includes(".bg-gradient-to-br{") && css.includes(".md\\:grid-cols-5{"), "the compiled Tailwind classes are inlined");
  assert.ok(!css.includes(".bg-sky-50{"), "a class that the renderer does not use is not in the CSS");
});

test("the template names its author and links the site, with the app version, and holds no email address", () => {
  const { version } = JSON.parse(read("../package.json"));
  assert.ok(TEMPLATE.includes('<meta name="author" content="James Ventura">'));
  assert.ok(RENDERER.includes('<span class="whitespace-nowrap">callbackd by James Ventura</span><span class="hidden sm:inline">·</span><a href="https://callbackd.jamesventura.dev" class="whitespace-nowrap hover:text-zinc-900 underline">callbackd.jamesventura.dev</a>'));
  assert.ok(TEMPLATE.includes(`"version":${JSON.stringify(version)}`), "the version from package.json");
  assert.ok(TEMPLATE.includes('viewBox=\\"0 0 128 128\\"'), "the logo from favicon.svg");
  assert.doesNotMatch(TEMPLATE, /[\w.+-]+@[\w-]+\.[\w.]+/);
});

// For each part of the report, class strings that the page uses for the same part. Each must be in both files.
const SECTIONS = {
  header: ["border-b border-zinc-200 bg-white", "max-w-5xl mx-auto px-6 py-4 flex items-center justify-between", "text-xs uppercase tracking-wide text-zinc-500 px-2 py-1 bg-zinc-100 rounded"],
  posting: ["text-lg font-semibold text-zinc-900", "text-sm text-zinc-600"],
  verdict: ["md:col-span-3", "relative overflow-hidden p-6 rounded-2xl border-2", "flex-shrink-0 w-14 h-14 rounded-full", "bg-gradient-to-br from-emerald-50 to-emerald-100", "bg-gradient-to-br from-rose-50 to-rose-100", "flex-1 min-w-0"],
  arrangement: ["md:col-span-2", "flex flex-col h-full", "bg-gradient-to-br from-sky-50 to-sky-100", "bg-gradient-to-br from-violet-50 to-violet-100", "bg-zinc-700"],
  counts: ["grid grid-cols-3 gap-3 mb-8", "text-2xl font-bold", "text-xs uppercase tracking-wide"],
  findings: ["space-y-2", "flex items-start gap-3 p-3 bg-white border", "flex-shrink-0 w-6 h-6 rounded-full", "bg-emerald-100 text-emerald-700", "bg-rose-100 text-rose-700", "bg-zinc-100 text-zinc-600"],
  checks: ["grid sm:grid-cols-2 lg:grid-cols-4 gap-3", "text-xs font-semibold text-zinc-700 mb-3", "ml-auto text-[10px] uppercase tracking-wide", "text-xs text-zinc-500 leading-snug mt-1 pl-3.5", "bg-zinc-300"],
  trail: ["mb-8 p-5 bg-zinc-50 border border-zinc-200 rounded-xl", "text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5", "text-xs px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-full text-zinc-700 font-mono", "text-zinc-900 hover:underline"],
  chips: ["inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border", "bg-emerald-50 text-emerald-700 border-emerald-200", "w-1.5 h-1.5 rounded-full"],
  breakdown: ["scroll-mt-4 bg-white border border-zinc-200 border-l-4", "border-l-amber-400", "text-base font-semibold text-zinc-900", "text-xs text-zinc-600 leading-relaxed bg-zinc-50 border border-zinc-100 rounded-md p-3"],
  // The report's footer wraps between its parts at 360 px (#423), so only the page's text classes are shared.
  footer: ["text-xs text-zinc-400 py-8", "hover:text-zinc-900 underline"],
};
const APP = read("../src/App.jsx");

test("each part of the report uses the page's Tailwind classes for that part", () => {
  for (const [section, classes] of Object.entries(SECTIONS)) {
    const page = section === "header" || section === "footer" ? PAGE + APP : PAGE;
    for (const c of classes) {
      assert.ok(page.includes(c), `${section}: the page no longer uses "${c}"`);
      assert.ok(RENDERER.includes(c), `${section}: the report does not use "${c}"`);
    }
  }
});

test("the parts come in the page's order", () => {
  const order = ["Legitimacy verdict", "Work arrangement", "Key findings", "Proof of work", "Research trail", "Category scores at a glance", "Detailed breakdown"];
  for (const src of [PAGE, RENDERER]) {
    const at = order.map((s) => src.indexOf(s));
    assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), at.join(","));
  }
});

// A test folder that is not temporary on any machine (the checkout itself may live in /tmp).
const homeTestRoot = () => { const d = join(homedir(), ".cache", "callbackd-tests"); mkdirSync(d, { recursive: true }); return d; };

test("fill-report.mjs fills the template with a result, from a file and from stdin", () => {
  const demo = JSON.parse(read("../src/demo/d3-deep-high-risk.json")).result;
  demo.summary = "</script><b>closing tag</b> " + demo.summary;
  demo.report = { date: "2026-11-29", checks_ran: "All three lookups ran." };
  // Not a temporary folder (fill-report.mjs refuses those, #447): a folder under the home folder, on any machine.
  const dir = mkdtempSync(join(homeTestRoot(), "fill-"));
  try {
    writeFileSync(join(dir, "r.json"), JSON.stringify(demo, null, 2));
    execFileSync(process.execPath, [FILL, "--out", dir, join(dir, "r.json"), "out.html"]);
    const html = readFileSync(join(dir, "out.html"), "utf8");
    const fromStdin = execFileSync(process.execPath, [FILL], { input: JSON.stringify(demo), encoding: "utf8" });
    assert.equal(fromStdin, html);
    assert.ok(!html.includes("{{RESULT_JSON}}"));
    const slot = html.match(/<script type="application\/json" id="callbackd-result">([\s\S]*?)<\/script>/)[1];
    assert.ok(!slot.includes("<") && slot.includes("\\u003c/script>"), "every < in the JSON is \\u003c");
    assert.deepEqual(JSON.parse(slot), demo);
    assert.equal(html.replace(slot, "{{RESULT_JSON}}"), TEMPLATE, "nothing else in the template changes");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the skill package has fill-report.mjs, and SKILL.md uses it before retyping", () => {
  assert.ok(skillZip().files.includes("callbackd/scripts/fill-report.mjs"));
  const skill = read("../skill/callbackd/SKILL.md");
  const script = skill.indexOf("node scripts/fill-report.mjs");
  const retype = skill.indexOf("Only where you cannot run scripts");
  assert.ok(script > 0 && retype > script);
});

test("the Other models prompt embeds the skill's template, word for word", () => {
  const embedded = PROMPT.match(/\n````html\n([\s\S]*)````\n$/)[1];
  assert.equal(embedded, TEMPLATE);
});

test("the Other models prompt asks for one order, a summary then the page, and never for JSON only", () => {
  assert.doesNotMatch(PROMPT, /no explanation outside the JSON|only valid JSON|respond in valid JSON|no markdown/i);
  assert.ok(PROMPT.includes("Your answer has two parts, in this order, and nothing else:\n1. A short summary for a person"));
  assert.ok(PROMPT.includes("2. The report page: the report template below, filled with the JSON result."));
  assert.match(PROMPT, /HTML artifact on claude\.ai; as a canvas or an HTML preview if you have one; otherwise as one ```html code block/);
});

test("the report template and the prompt carry app/package.json's version (#419: a version bump fails until build-skill-refs.mjs reruns)", () => {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const file of ["../skill/callbackd/reference/report-template.html", "../public/callbackd-prompt.md"]) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8");
    const found = [...text.matchAll(/"version":"([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(found, [version], `${file}: version ${found.join(", ")}, app/package.json says ${version}`);
  }
});

test("the footer keeps the owner's name and the site's address each on one line (#423)", () => {
  assert.ok(RENDERER.includes('<span class="whitespace-nowrap">callbackd by James Ventura</span>'));
  assert.ok(RENDERER.includes('class="whitespace-nowrap hover:text-zinc-900 underline">callbackd.jamesventura.dev</a>'));
  assert.match(TEMPLATE, /\.whitespace-nowrap\{white-space:nowrap\}/, "the CSS has the class");
});

test("below sm the footers hide their separators and keep each item whole (PR #46 notes 2 and 6)", () => {
  const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  for (const [name, text] of [["the report", RENDERER], ["the site", app]]) {
    const footer = text.slice(text.indexOf("<footer"), text.indexOf("</footer>"));
    assert.match(footer, /flex flex-wrap/, `${name}: the footer wraps between items`);
    const separators = footer.match(/<span class(Name)?="[^"]*">·<\/span>/g) || [];
    assert.ok(separators.length >= 2, name);
    for (const s of separators) assert.match(s, /hidden sm:inline/, `${name}: ${s}`);
  }
  assert.match(app, /className="whitespace-nowrap hover:text-zinc-900 underline">\s*Get the skill/);
});

test("fill-report.mjs writes into any absolute starting folder, a temporary one included, but never the skill's own folder (#447, #449)", () => {
  const demo = JSON.stringify(JSON.parse(read("../src/demo/d1-quick-legitimate.json")).result);
  const skillDir = new URL("../skill/callbackd/", import.meta.url).pathname;
  const tmp = mkdtempSync(join(tmpdir(), "callbackd-fill-tmp-"));
  const run = (...args) => {
    try { execFileSync(process.execPath, [FILL, ...args], { input: demo, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }); return { code: 0 }; }
    catch (e) { return { code: e.status, err: String(e.stderr) }; }
  };
  try {
    assert.equal(run("--out", tmp, "-", "r.html").code, 0, "a starting folder under the temporary folder works");
    assert.ok(readFileSync(join(tmp, "r.html"), "utf8").includes('id="callbackd-result"'));
    for (const [why, args, text] of [
      ["the skill's own folder", ["--out", skillDir, "-", "r.html"], /inside the skill's own folder/],
      ["a folder inside the skill", ["--out", join(skillDir, "reference"), "-", "r.html"], /inside the skill's own folder/],
      ["a relative folder", ["--out", "reports", "-", "r.html"], /absolute path/],
      ["no --out", ["-", "r.html"], /give --out/],
      ["a path as the name", ["--out", tmp, "-", "../r.html"], /file name only/],
    ]) {
      const r = run(...args);
      assert.equal(r.code, 2, why);
      assert.match(r.err, text, why);
    }
    assert.deepEqual(readdirSync(skillDir).filter((f) => f.endsWith(".html")), [], "nothing was written to the skill's folder");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
