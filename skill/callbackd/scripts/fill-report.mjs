// Fills the report template with a callbackd result. Node 18 or newer; no packages.
//   node scripts/fill-report.mjs --out "/the/user's/starting/folder" result.json "2026-11-29 - Senior Backend Engineer - Example Co.html"
//   node scripts/fill-report.mjs - < result.json          (prints the HTML; no file)
// The report goes into the --out folder: an absolute path to the folder the user started in (#447, #449). The
// script refuses the skill's own folder, because a report there is lost when the skill is updated; any other folder
// works, a temporary one included (a sandbox's working folder may be under /tmp). Every "<" in the JSON becomes
// \u003c, so the posting text cannot close the <script> element that holds it.
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export function fillReport(template, json) {
  const result = JSON.stringify(JSON.parse(json)).replace(/</g, "\\u003c");
  return template.replace("{{RESULT_JSON}}", () => result);
}

const SKILL_DIR = resolve(fileURLToPath(new URL("..", import.meta.url)));
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
const inside = (dir, parent) => { const d = real(dir), p = real(parent); return d === p || d.startsWith(p.endsWith(sep) ? p : p + sep); };

// Why the folder cannot take the report, or null when it can.
export function outFolderProblem(dir) {
  if (!dir) return "give --out with the absolute path of the folder the user started in (run pwd at the start)";
  if (!isAbsolute(dir)) return `--out must be an absolute path, not "${dir}"`;
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return `--out "${dir}" is not a folder`;
  if (inside(dir, SKILL_DIR)) return `--out "${dir}" is inside the skill's own folder; a report there is lost when the skill is updated. Use the folder the user started in`;
  return null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--out");
  const out = at >= 0 ? args.splice(at, 2)[1] : null;
  const [input = "-", name] = args;
  const template = readFileSync(new URL("../reference/report-template.html", import.meta.url), "utf8");
  const html = fillReport(template, readFileSync(input === "-" ? 0 : input, "utf8"));
  if (!name && out === null) {
    process.stdout.write(html);
  } else {
    const problem = outFolderProblem(out);
    if (problem) { console.error(`fill-report: ${problem}.`); process.exit(2); }
    if (!name || basename(name) !== name) { console.error(`fill-report: give the report's file name only, such as "<name>.html", not a path.`); process.exit(2); }
    const path = join(out, name);
    writeFileSync(path, html);
    console.log(`wrote ${path}`);
  }
}
