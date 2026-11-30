// The report renderer: a pure function from a callbackd result to the report page. The report template embeds this
// file without its comment lines, and the tests run it in Node. RUBRIC is injected by the template.
// The class names are the ones that src/components/Results.jsx uses for the same parts, so the report looks like the
// results page. The template's CSS is compiled from this file alone, so every class is written out in full here.
function renderReport(result, meta, RUBRIC) {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === "http:" || x.protocol === "https:" ? x.href : null; } catch { return null; } };
  const list = (x) => (Array.isArray(x) ? x : []);
  const find = (items, id, fallback) => items.find((x) => x.id === id) || items.find((x) => x.id === fallback);
  // Per hue, as in Results.jsx: [card, text, accent, icon, chip, card edge, finding icon, finding border].
  const HUE = {
    emerald: ["bg-gradient-to-br from-emerald-50 to-emerald-100 border-emerald-300", "text-emerald-900", "text-emerald-700", "bg-emerald-500", "bg-emerald-50 text-emerald-700 border-emerald-200", "border-l-emerald-400", "bg-emerald-100 text-emerald-700", "border-emerald-200"],
    amber: ["bg-gradient-to-br from-amber-50 to-amber-100 border-amber-300", "text-amber-900", "text-amber-700", "bg-amber-500", "bg-amber-50 text-amber-700 border-amber-200", "border-l-amber-400"],
    rose: ["bg-gradient-to-br from-rose-50 to-rose-100 border-rose-300", "text-rose-900", "text-rose-700", "bg-rose-500", "bg-rose-50 text-rose-700 border-rose-200", "border-l-rose-400", "bg-rose-100 text-rose-700", "border-rose-200"],
    sky: ["bg-gradient-to-br from-sky-50 to-sky-100 border-sky-300", "text-sky-900", "text-sky-700", "bg-sky-500"],
    violet: ["bg-gradient-to-br from-violet-50 to-violet-100 border-violet-300", "text-violet-900", "text-violet-700", "bg-violet-500"],
    zinc: ["bg-gradient-to-br from-zinc-50 to-zinc-100 border-zinc-300", "text-zinc-900", "text-zinc-600", "bg-zinc-700", "", "", "bg-zinc-100 text-zinc-600", "border-zinc-200"],
  };
  const COLOR = { green: HUE.emerald, amber: HUE.amber, red: HUE.rose, gray: ["", "", "text-zinc-400", "bg-zinc-300"] };
  const PLACE = { remote: ["🌐", HUE.sky], hybrid: ["⇆", HUE.violet], in_person: ["🏢", HUE.zinc], unclear: ["?", HUE.amber] };
  const FINDING = { positive: ["+", HUE.emerald], negative: ["−", HUE.rose], neutral: ["•", HUE.zinc] };
  const LABEL = "text-xs uppercase tracking-wider text-zinc-500";
  const CHIP = "inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border";
  const BOX = "p-4 bg-white border border-zinc-200 rounded-lg";
  const PANEL = "mb-8 p-5 bg-zinc-50 border border-zinc-200 rounded-xl";
  const ICON = "flex-shrink-0 w-14 h-14 rounded-full text-white flex items-center justify-center shadow-md";
  const TEXT = "text-sm leading-relaxed";
  const label = (text, note) => `<div class="${LABEL} mb-3">${text}${note ? `<span class="text-zinc-400 normal-case font-normal ml-2">${note}</span>` : ""}</div>`;
  const dot = (bg) => `<span class="flex-shrink-0 w-1.5 h-1.5 rounded-full ${bg}"></span>`;
  const big = (hue, head, title, mb) => `<div class="text-xs uppercase tracking-wider ${hue[2]} mb-1">${head}</div><div class="text-3xl font-bold ${hue[1]} ${mb}">${esc(title)}</div>`;
  const hero = (span, hue, body) => `<div class="${span} relative overflow-hidden p-6 rounded-2xl border-2 ${hue[0]}">${body}</div>`;

  const deep = result.mode === "deep_research";
  const verdict = find(RUBRIC.verdicts, result.overall_verdict, "needs_scrutiny");
  const cats = RUBRIC.categories.map((c, i) => ({ ...c, i, r: (result.categories || {})[c.id] })).filter((c) => c.r);
  const score = (r) => find(RUBRIC.scores, r.score, "yellow");
  const out = [];

  out.push(`<div class="w-full max-w-3xl mx-auto"><div class="flex items-center justify-between mb-6"><span class="text-sm text-zinc-500">Report of ${esc(meta.date)}</span><span class="text-xs uppercase tracking-wide text-zinc-500 px-2 py-1 bg-zinc-100 rounded">${deep ? "Deep Research — Verified" : "Quick Check"}</span></div><div class="mb-6"><div class="text-xs uppercase tracking-wide text-zinc-500 mb-1">Analyzed posting</div><div class="text-lg font-semibold text-zinc-900">${esc(result.posting_title || "Untitled")}</div><div class="text-sm text-zinc-600">${esc(result.posting_company || "Unknown")}</div></div>`);

  const v = COLOR[verdict.color];
  out.push(`<div class="grid md:grid-cols-5 gap-4 mb-6">${hero("md:col-span-3", v, `<div class="flex items-start gap-4"><div class="${ICON} ${v[3]} text-3xl font-bold">${esc(verdict.icon)}</div><div class="flex-1 min-w-0">${big(v, "Legitimacy verdict", verdict.label, "mb-3")}<p class="${TEXT} ${v[1]}">${esc(result.summary)}</p></div></div>`)}`);
  if (result.work_arrangement) {
    const a = find(RUBRIC.arrangements, result.work_arrangement, "unclear");
    const [icon, h] = PLACE[a.id];
    const note = result.work_arrangement_note ? `<p class="${TEXT} ${h[1]} mt-auto">${esc(result.work_arrangement_note)}</p>` : "";
    out.push(hero("md:col-span-2", h, `<div class="flex flex-col h-full"><div class="${ICON} ${h[3]} text-2xl mb-3">${icon}</div>${big(h, "Work arrangement", a.label, "mb-2")}${note}</div>`));
  }
  // The page puts each count's color on its two lines; here the box carries it and the lines inherit it.
  out.push(`</div><div class="grid grid-cols-3 gap-3 mb-8">${RUBRIC.scores.map((s) => `<div class="p-3 rounded-lg border text-center ${COLOR[s.color][4]}"><div class="text-2xl font-bold">${cats.filter((c) => c.r.score === s.id).length}</div><div class="text-xs uppercase tracking-wide">${esc(s.label)}</div></div>`).join("")}</div>`);

  const findings = list(result.key_findings);
  if (findings.length) out.push(`<div class="mb-8">${label("Key findings", deep ? "from the posting and our web research" : "from the posting text")}<ul class="space-y-2">${findings.map((f) => {
    const [icon, h] = FINDING[f?.type] || FINDING.neutral;
    return `<li class="flex items-start gap-3 p-3 bg-white border ${h[7]} rounded-lg"><span class="flex-shrink-0 w-6 h-6 rounded-full ${h[6]} flex items-center justify-center text-sm font-bold">${icon}</span><span class="${TEXT} text-zinc-800">${esc(f?.text)}</span></li>`;
  }).join("")}</ul></div>`);

  const checks = list(result.checks).filter(Boolean);
  const group = (c) => c.group || "Other";
  if (deep && checks.length) {
    const groups = [...new Set([...RUBRIC.checkGroups.map((g) => g.group), ...checks.map(group)])].filter((g) => checks.some((c) => group(c) === g));
    out.push(`<div class="mb-8">${label("Proof of work", "what our research pass checked for this posting")}<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">${groups.map((g) => `<div class="${BOX}"><div class="text-xs font-semibold text-zinc-700 mb-3">${esc(g)}</div><ul class="space-y-3">${checks.filter((c) => group(c) === g).map((c) => {
      const st = find(RUBRIC.checkStatuses, c.status, "skipped");
      const h = COLOR[st.color];
      return `<li class="text-sm"><div class="flex items-center gap-2">${dot(h[3])}<span class="font-medium text-zinc-800">${esc(c.signal)}</span><span class="ml-auto text-[10px] uppercase tracking-wide ${h[2]}">${esc(st.label)}</span></div>${c.detail ? `<p class="text-xs text-zinc-500 leading-snug mt-1 pl-3.5">${esc(c.detail)}</p>` : ""}</li>`;
    }).join("")}</ul></div>`).join("")}</div></div>`);
  }

  // The skill's result may have a research_trail only; the website's also has queries, and sources as { url, title }.
  const sources = list(result.sources).map((s) => (typeof s === "string" ? { url: s } : s)).filter((s) => s && safeUrl(s.url));
  const trail = list(result.research_trail).filter((t) => t && t.topic).map((t) => ({
    topic: t.topic, summary: t.summary, queries: list(t.queries).filter(Boolean),
    sources: list(t.sources).filter(safeUrl).map((u) => sources.find((s) => s.url === u) || { url: u }),
  })).filter((t) => t.summary || t.queries.length || t.sources.length);
  const queries = list(result.queries).filter((q) => q && !trail.some((t) => t.queries.includes(q)));
  const rest = sources.filter((s) => !trail.some((t) => t.sources.some((x) => x.url === s.url)));
  const small = (text) => `<div class="text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">${text}</div>`;
  const chips = (qs) => `<div class="flex flex-wrap gap-1.5 mb-3">${qs.map((q) => `<span class="text-xs px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-full text-zinc-700 font-mono">${esc(q)}</span>`).join("")}</div>`;
  // break-words: the page shows a source's title; a bare URL is one long word that would widen a phone screen.
  const links = (ss) => `<ul class="space-y-1">${ss.map((s) => { const u = safeUrl(s.url); return `<li class="text-sm break-words"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer" class="text-zinc-900 hover:underline">${esc(s.title || u)}</a><span class="text-xs text-zinc-500 ml-2">${esc(new URL(u).hostname.replace(/^www\./, ""))}</span></li>`; }).join("")}</ul>`;
  const topic = (name, mb, body) => `<div class="${BOX}"><div class="text-sm font-semibold text-zinc-900 ${mb}">${esc(name)}</div>${body}</div>`;
  if (deep && (trail.length || queries.length || rest.length)) {
    out.push(`<div class="${PANEL}"><div class="${LABEL} mb-4">Research trail</div><div class="space-y-3">${trail.map((t) => topic(t.topic, "mb-1", (t.summary ? `<div class="${TEXT} text-zinc-700 mb-3">${esc(t.summary)}</div>` : "") + (t.queries.length ? small("Searches") + chips(t.queries) : "") + (t.sources.length ? small("Sources") + links(t.sources) : ""))).join("")}${queries.length || rest.length ? topic("Other searches", "mb-3", (queries.length ? chips(queries) : "") + (rest.length ? links(rest) : "")) : ""}</div></div>`);
  }

  out.push(`<div class="mb-8"><div class="${LABEL} mb-2">Category scores at a glance</div><div class="flex flex-wrap gap-2">${cats.map((c) => { const h = COLOR[score(c.r).color]; return `<a href="#cat-${esc(c.id)}" class="${CHIP} ${h[4]} hover:opacity-80">${dot(h[3])}${esc(c.short)}</a>`; }).join("")}</div></div>`);

  out.push(`<div class="mb-8">${label("Detailed breakdown")}<div class="space-y-3">${cats.map((c) => {
    const s = score(c.r);
    const h = COLOR[s.color];
    return `<div id="cat-${esc(c.id)}" class="scroll-mt-4 bg-white border border-zinc-200 border-l-4 ${h[5]} rounded-lg p-5"><div class="flex items-start justify-between gap-3 mb-2"><div class="flex items-center gap-2"><span class="text-xs font-mono text-zinc-400">${String(c.i + 1).padStart(2, "0")}</span><h3 class="text-base font-semibold text-zinc-900">${esc(c.label)}</h3></div><span class="flex-shrink-0 ${CHIP} font-medium ${h[4]}">${dot(h[3])}${esc(s.label)}</span></div><p class="${TEXT} text-zinc-800 mb-3">${esc(c.r.verdict)}</p><div class="text-xs text-zinc-600 leading-relaxed bg-zinc-50 border border-zinc-100 rounded-md p-3"><span class="font-semibold text-zinc-700">Evidence: </span>${esc(c.r.evidence)}</div></div>`;
  }).join("")}</div></div>`);

  if (meta.checksRan) out.push(`<div class="${PANEL}"><div class="${LABEL} mb-2">Checks that ran</div><p class="${TEXT} text-zinc-700">${esc(meta.checksRan)}</p></div>`);

  return `<div class="min-h-screen bg-zinc-50 text-zinc-900"><header class="border-b border-zinc-200 bg-white"><div class="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between"><div class="flex items-center gap-2 text-xl font-bold tracking-tight">${meta.logo || ""}callbackd</div><div class="text-xs text-zinc-500">Job posting legitimacy analyzer</div></div></header><main class="px-6 py-10">${out.join("")}</div></main><footer class="flex flex-wrap justify-center gap-x-3 gap-y-1 px-6 text-xs text-zinc-400 py-8"><span class="whitespace-nowrap">callbackd by James Ventura</span><span class="hidden sm:inline">·</span><a href="https://callbackd.jamesventura.dev" class="whitespace-nowrap hover:text-zinc-900 underline">callbackd.jamesventura.dev</a>${meta.version ? `<span class="hidden sm:inline">·</span><span class="whitespace-nowrap">v${esc(meta.version)}</span>` : ""}</footer></div>`;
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
