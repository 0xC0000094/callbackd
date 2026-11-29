// The report renderer: a pure function from a callbackd result to the report's HTML body. The report template
// embeds this file, and the tests run it in Node. RUBRIC is injected by the template.
function renderReport(result, meta, RUBRIC) {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === "http:" || x.protocol === "https:" ? x.href : null; } catch { return null; } };
  const byId = (list, id) => list.find((x) => x.id === id) || list[list.length - 1];
  const verdict = byId(RUBRIC.verdicts, result.overall_verdict);
  const arrangement = byId(RUBRIC.arrangements, result.work_arrangement);
  const color = (name) => RUBRIC.colors[name] || RUBRIC.colors.gray;
  const deep = result.mode === "deep_research";
  const cats = RUBRIC.categories.map((c) => ({ ...c, r: (result.categories || {})[c.id] || {} }));
  const count = (id) => cats.filter((c) => c.r.score === id).length;
  const dot = (hex) => `<span class="dot" style="background:${hex}"></span>`;
  const title = reportTitle(result, meta);
  const parts = [];
  parts.push(`<header><div class="brand">callbackd</div><div class="mode">${deep ? "Deep Research" : "Quick Check"}</div></header>`);
  parts.push(`<h1>${esc(title)}</h1>`);
  parts.push(`<section class="hero" style="border-color:${color(verdict.color)}"><div class="icon" style="background:${color(verdict.color)}">${esc(verdict.icon)}</div><div><div class="label">Legitimacy verdict</div><div class="verdict">${esc(verdict.label)}</div><p>${esc(result.summary)}</p></div></section>`);
  parts.push(`<section class="card"><div class="label">Work arrangement</div><div class="big">${esc(arrangement.label)}</div><p>${esc(result.work_arrangement_note)}</p></section>`);
  parts.push(`<section class="counts">${RUBRIC.scores.map((s) => `<div class="count">${dot(color(s.color))}<b>${count(s.id)}</b> ${esc(s.label)}</div>`).join("")}</section>`);
  const findings = Array.isArray(result.key_findings) ? result.key_findings : [];
  if (findings.length) parts.push(`<section class="card"><h2>Key findings</h2><ul class="findings">${findings.map((f) => `<li class="${esc(f.type)}">${esc(f.text)}</li>`).join("")}</ul></section>`);
  parts.push(`<section class="card"><h2>Categories</h2><table><thead><tr><th>Category</th><th>Score</th><th>Verdict and evidence</th></tr></thead><tbody>${cats.map((c) => {
    const s = RUBRIC.scores.find((x) => x.id === c.r.score);
    return `<tr><td>${esc(c.label)}</td><td>${s ? `${dot(color(s.color))}${esc(s.label)}` : "Not scored"}</td><td>${esc(c.r.verdict)}${c.r.evidence ? `<div class="evidence">Evidence: ${esc(c.r.evidence)}</div>` : ""}</td></tr>`;
  }).join("")}</tbody></table></section>`);
  if (deep) {
    const checks = Array.isArray(result.checks) ? result.checks : [];
    parts.push(`<section class="card"><h2>Checks</h2>${RUBRIC.checkGroups.map((g) => {
      const rows = checks.filter((c) => c.group === g.group);
      if (!rows.length) return "";
      return `<h3>${esc(g.group)}</h3><ul class="checks">${rows.map((c) => { const st = RUBRIC.checkStatuses.find((x) => x.id === c.status) || RUBRIC.checkStatuses[RUBRIC.checkStatuses.length - 1]; return `<li>${dot(color(st.color))}<b>${esc(c.signal)}</b> <span class="status">${esc(st.label)}</span><div class="evidence">${esc(c.detail)}</div></li>`; }).join("")}</ul>`;
    }).join("")}</section>`);
    const trail = Array.isArray(result.research_trail) ? result.research_trail : [];
    if (trail.length) parts.push(`<section class="card"><h2>Research trail</h2>${trail.map((t) => `<h3>${esc(t.topic)}</h3><p>${esc(t.summary)}</p>${(t.queries || []).length ? `<div class="evidence">Searches: ${(t.queries || []).map(esc).join("; ")}</div>` : ""}${(t.sources || []).map(safeUrl).filter(Boolean).map((u) => `<div class="evidence"><a href="${esc(u)}" rel="noopener noreferrer">${esc(u)}</a></div>`).join("")}`).join("")}</section>`);
    if (meta && meta.checksRan) parts.push(`<section class="card"><h2>Checks that ran</h2><p>${esc(meta.checksRan)}</p></section>`);
  }
  parts.push(`<footer>Made with the callbackd skill · <a href="https://callbackd.jamesventura.dev">callbackd.jamesventura.dev</a></footer>`);
  return parts.join("\n");
}

// The report's name, also its file name. Control characters become a space; / \\ | become "-" between words and a
// space next to spaces; : * ? " < > go. Each part is cut by UTF-8 bytes on whole characters (title 120, company 80),
// so the name with ".html" stays under the 255-byte limit of Linux and macOS.
function reportTitle(result, meta) {
  const utf8 = new TextEncoder();
  const cut = (s, maxBytes) => {
    let out = "", bytes = 0;
    for (const ch of s) {
      const n = utf8.encode(ch).length;
      if (bytes + n > maxBytes) break;
      out += ch;
      bytes += n;
    }
    return out;
  };
  const part = (s, fallback, maxBytes) => {
    const clean = String(s || "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s*[\\/|]\s*/g, (m) => (/\s/.test(m) ? " " : "-"))
      .replace(/[:*?"<>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return cut(clean, maxBytes).replace(/[ .]+$/, "") || fallback;
  };
  return `${meta.date} - ${part(result.posting_title, "Untitled", 120)} - ${part(result.posting_company, "Unknown", 80)}`;
}
