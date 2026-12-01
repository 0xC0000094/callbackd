import { useEffect, useRef, useState } from "react";
import { HOSTNAME_NOT_ALLOWED, TURNSTILE_SITE_KEY, botCheckProblem, startBotCheck } from "../turnstile.js";
import { finePrint } from "../finePrint.js";

function readHandoffFromHash() {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash || "";
  const match = hash.match(/[#&]cbd=([^&]+)/);
  if (!match) return null;
  try {
    const json = decodeURIComponent(escape(atob(match[1])));
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === "object") {
      return {
        url: typeof parsed.url === "string" ? parsed.url : "",
        text: typeof parsed.text === "string" ? parsed.text : "",
      };
    }
  } catch {
    // ignore malformed payload
  }
  return null;
}


export const SKILL_OFFER = "Use your own AI subscription?";
export const SKILL_LINK = "Download the skill here";

const SITE = "https://callbackd.jamesventura.dev/";

export default function JobInput({ onSubmit, draft, onDraft, onDeepExample, onExample }) {
  const [url, setUrl] = useState(draft.url);
  const [text, setText] = useState(draft.text);
  const [busy, setBusy] = useState(false);
  const [scrapeError, setScrapeError] = useState("");
  const [handoffNotice, setHandoffNotice] = useState("");
  const [providers, setProviders] = useState([]);
  const [deepLive, setDeepLive] = useState(false);
  const [deepNote, setDeepNote] = useState(false);
  const [botCheck, setBotCheck] = useState({ status: "checking" });
  const widget = useRef(null);
  const botCheckControl = useRef(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !widget.current) return;
    const control = startBotCheck({ el: widget.current, siteKey: TURNSTILE_SITE_KEY, onState: setBotCheck });
    botCheckControl.current = control;
    return () => control.stop();
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/providers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { providers: [] }))
      .then((data) => {
        if (cancelled) return;
        setProviders(Array.isArray(data.providers) ? data.providers : []);
        setDeepLive(data.deepResearch === true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    onDraft({ url, text });
  }, [url, text, onDraft]);

  useEffect(() => {
    const handoff = readHandoffFromHash();
    if (!handoff) return;
    if (handoff.text) setText(handoff.text);
    if (handoff.url) setUrl(handoff.url);
    setHandoffNotice(
      "Loaded from the Callbackd browser extension. Pick a mode to run the analysis.",
    );
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }, []);

  const hasUrl = url.trim().length > 0;
  const hasText = text.trim().length >= 100;
  const humanToken = botCheck.status === "passed" ? botCheck.token : "";
  const canSubmit = (hasUrl || hasText) && (!TURNSTILE_SITE_KEY || Boolean(humanToken));

  async function handleRun(mode) {
    setScrapeError("");
    if (mode === "deep" && !deepLive) {
      setDeepNote(true);
      return;
    }
    if (!canSubmit || busy) return;

    if (hasText) {
      onSubmit(
        {
          jobDescription: text.trim(),
          company: "",
          title: "",
          source: "text",
        },
        mode,
        undefined,
        humanToken,
      );
      botCheckControl.current?.retry();
      return;
    }

    setBusy(true);
    try {
      const r = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await r.json();
      if (data.success) {
        onSubmit(
          {
            jobDescription: data.description,
            company: data.company || "",
            title: data.title || "",
            source: "url",
          },
          mode,
          undefined,
          humanToken,
        );
        botCheckControl.current?.retry();
      } else {
        setScrapeError(
          data.reason ||
            "We couldn't read that URL. Paste the posting text below instead.",
        );
      }
    } catch {
      setScrapeError(
        "Network error while reading the URL. Paste the posting text below instead.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Job posting URL
          <span className="text-zinc-400 font-normal ml-1">— optional</span>
        </label>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://company.com/careers/role"
          className="w-full px-4 py-3 rounded-lg border border-zinc-300 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 outline-none"
        />
        <p className="text-xs text-zinc-500 mt-1">
          Direct company careers pages only. LinkedIn / Indeed / Glassdoor URLs
          won't work — paste the text instead.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Job posting text
          <span className="text-zinc-400 font-normal ml-1">
            — paste it here, or leave blank if you provided a URL
          </span>
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste the full job description here…"
          rows={10}
          className="w-full px-4 py-3 rounded-lg border border-zinc-300 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 outline-none font-mono text-sm"
        />
        <p className="text-xs text-zinc-500 mt-1">
          {text.trim().length === 0 ? (
            <span>
              If you don't have a URL, paste at least 100 characters. We'll
              detect the company and title automatically.
            </span>
          ) : (
            <>
              {text.trim().length} characters
              {text.trim().length < 100 && (
                <span className="text-amber-600"> — minimum 100</span>
              )}
            </>
          )}
        </p>
      </div>

      {handoffNotice && (
        <div className="text-sm text-sky-800 bg-sky-50 border border-sky-200 rounded-md p-3">
          {handoffNotice}
        </div>
      )}

      {scrapeError && (
        <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
          {scrapeError}
        </div>
      )}


      {TURNSTILE_SITE_KEY && <div ref={widget} className="flex justify-center" />}

      {TURNSTILE_SITE_KEY && botCheck.status === "waiting" && (
        <p role="status" className="text-sm text-center text-zinc-600">
          Tick the box above to enable Quick Check.
        </p>
      )}

      {TURNSTILE_SITE_KEY && botCheck.status === "failed" && (
        <div role="status" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3 space-y-2">
          <p>
            {botCheckProblem(botCheck)} Quick Check stays off until the bot check passes.{" "}
            {botCheck.code === HOSTNAME_NOT_ALLOWED && window.location.hostname !== new URL(SITE).hostname && (
              <>
                Open <a href={SITE} className="font-medium underline">callbackd.jamesventura.dev</a> instead.{" "}
              </>
            )}
            <button type="button" onClick={() => botCheckControl.current?.retry()} className="font-medium underline">
              Try again
            </button>
          </p>
          <p>
            Or{" "}
            <button type="button" onClick={onExample} className="font-medium underline">
              see an example
            </button>
            , or use your own AI subscription:{" "}
            <a href="/skill" className="font-medium underline">download the skill here</a>.
          </p>
          {botCheck.code && <p className="text-xs">Error code: {botCheck.code}</p>}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleRun("quick")}
          disabled={!canSubmit || busy}
          className="group flex flex-col items-start text-left p-4 rounded-lg border border-zinc-200 bg-white hover:border-zinc-900 hover:shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">⚡</span>
            <span className="font-semibold text-zinc-900">Quick Check</span>
          </div>
          <span className="text-xs text-zinc-500">
            Pattern analysis, results in seconds
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleRun("deep")}
          disabled={deepLive ? !canSubmit || busy : busy}
          className="group flex flex-col items-start text-left p-4 rounded-lg border border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition relative"
        >
          <div className="absolute top-3 right-3 text-[10px] uppercase tracking-wide bg-white/15 px-2 py-0.5 rounded-full">
            30–60s
          </div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">🔍</span>
            <span className="font-semibold">Deep Research</span>
          </div>
          <span className="text-xs text-zinc-300">
            {deepLive
              ? "Verified — we look up the company and check their claims"
              : "In your own AI subscription, with the skill"}
          </span>
        </button>
      </div>

      {deepNote && !deepLive && (
        <div role="status" className="text-sm text-sky-900 bg-sky-50 border border-sky-200 rounded-md p-3">
          <p>
            {SKILL_OFFER}{" "}
            <a href="/skill" className="font-medium underline">{SKILL_LINK}</a>
            . Or{" "}
            <button type="button" onClick={onDeepExample} className="font-medium underline">
              see a Deep Research example
            </button>
            .
          </p>
        </div>
      )}

      {providers.length > 0 && (
        <p className="text-xs text-zinc-500" data-testid="fine-print">
          {finePrint(providers)}
        </p>
      )}

      {busy && (
        <p className="text-center text-sm text-zinc-500">Reading the URL…</p>
      )}

      {!deepNote && (
        <p className="text-sm text-center text-zinc-600">
          {SKILL_OFFER}{" "}
          <a href="/skill" className="font-medium text-zinc-900 underline">{SKILL_LINK}</a>
        </p>
      )}

      <p className="text-xs text-center text-zinc-400">
        Paste a URL, the posting text, or both. We'll auto-detect the company
        and title.
      </p>
    </div>
  );
}
