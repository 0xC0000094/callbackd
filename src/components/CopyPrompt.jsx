import { useEffect, useRef, useState } from "react";
import { claudeLink } from "../claudeLink.js";
import { APP_VERSION } from "../version.js";

// The prompt's text comes from the served file, so the page has no second copy that could differ.
async function fetchPrompt(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`the prompt answered ${r.status}`);
  return r.text();
}

// Safari allows a clipboard write only inside the click, so the write starts at once with a promise of the text.
function writeText(textPromise) {
  if (typeof ClipboardItem === "function" && navigator.clipboard?.write) {
    return navigator.clipboard.write([new ClipboardItem({ "text/plain": textPromise.then((t) => new Blob([t], { type: "text/plain" })) })]);
  }
  return textPromise.then((t) => navigator.clipboard.writeText(t));
}

const LABELS = { ready: "Copy for LLM", copying: "Copying…", copied: "Copied", failed: "Copy failed" };
const COPIED_MS = 2000;

export default function CopyPrompt({ url }) {
  const [state, setState] = useState("ready");
  const [problem, setProblem] = useState(null); // { text } when the copy failed: the prompt, or "" when it did not load
  const [inClaude, setInClaude] = useState(false);
  const [open, setOpen] = useState(false);
  const prompt = useRef(null);
  const root = useRef(null);
  const caret = useRef(null);
  const timer = useRef(0);

  const load = () => {
    if (!prompt.current) {
      prompt.current = fetchPrompt(url);
      prompt.current.catch(() => { prompt.current = null; }); // the next click tries again
    }
    return prompt.current;
  };

  useEffect(() => {
    load();
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    root.current.querySelector("[role=menuitem]").focus();
    const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  async function copy(forClaude) {
    clearTimeout(timer.current);
    setOpen(false);
    setProblem(null);
    setInClaude(false);
    setState("copying");
    const text = load();
    try {
      await writeText(text);
      setState("copied");
      setInClaude(forClaude);
      timer.current = setTimeout(() => setState("ready"), COPIED_MS);
    } catch {
      setState("failed");
      setProblem({ text: await text.catch(() => "") });
    }
  }

  function onMenuKey(e) {
    const items = [...root.current.querySelectorAll("[role=menuitem]")];
    const at = items.indexOf(document.activeElement);
    if (e.key === "Escape") { setOpen(false); caret.current.focus(); }
    else if (e.key === "ArrowDown") items[(at + 1) % items.length].focus();
    else if (e.key === "ArrowUp") items[(at - 1 + items.length) % items.length].focus();
    else if (e.key === "Tab") { setOpen(false); return; }
    else return;
    e.preventDefault();
  }

  const item = "block w-full px-4 py-2 text-left text-sm text-zinc-900 hover:bg-zinc-100 focus:bg-zinc-100 outline-none";
  return (
    <div>
      <div ref={root} className="relative inline-flex">
        <button type="button" onClick={() => copy(false)} className="inline-flex items-center gap-2 rounded-l-xl bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-800">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
            <path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" />
          </svg>
          {LABELS[state]}
        </button>
        <button
          ref={caret}
          type="button"
          aria-label="More ways to get the prompt"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}
          className="rounded-r-xl border-l border-zinc-600 bg-zinc-900 px-3 text-white hover:bg-zinc-800"
        >
          <span aria-hidden="true">▾</span>
        </button>
        {open && (
          <div role="menu" aria-label="More ways to get the prompt" onKeyDown={onMenuKey} className="absolute left-0 top-full z-10 mt-1 w-52 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg">
            <a role="menuitem" href={url} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={item}>View as Markdown</a>
            <a role="menuitem" href={claudeLink(APP_VERSION)} target="_blank" rel="noopener noreferrer" onClick={() => copy(true)} className={item}>Open in Claude</a>
            <a role="menuitem" href={url} download onClick={() => setOpen(false)} className={item}>Download</a>
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">{state === "copied" ? "The prompt is copied." : ""}</p>
      {inClaude && (
        <p role="status" className="mt-3 text-sm text-zinc-700">If Claude cannot open the link, paste the prompt: it is already copied.</p>
      )}
      {problem && (
        <div role="alert" className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {problem.text ? (
            <>
              <p>Your browser did not allow the copy. Select the text in the box and copy it, or <a href={url} download className="font-medium underline">download the prompt</a>.</p>
              <textarea readOnly aria-label="The prompt" value={problem.text} rows={8} onFocus={(e) => e.target.select()} className="mt-2 w-full rounded-md border border-zinc-300 bg-white p-2 font-mono text-xs text-zinc-900" />
            </>
          ) : (
            <p>The prompt did not load. Check your connection and try again, or <a href={url} download className="font-medium underline">download the prompt</a>.</p>
          )}
        </div>
      )}
    </div>
  );
}
