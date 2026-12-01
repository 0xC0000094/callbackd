import { useEffect, useRef, useState } from "react";
import JobInput from "./components/JobInput.jsx";
import LoadingState from "./components/LoadingState.jsx";
import Results from "./components/Results.jsx";
import DemoPicker, { DemoIntro } from "./components/DemoPicker.jsx";
import { DEMOS } from "./demo/index.js";
import { APP_VERSION } from "./version.js";


const QUICK_REPLAY = ["reading", "analyzing", "writing"];
const DEEP_REPLAY = ["reading", "researching", "verifying", "writing"];
const REPLAY_STEP_MS = 700;
const EMPTY_DRAFT = { url: "", text: "" };

// The typed posting stays in this tab's storage, so it is still there on Back from another page, such as /skill.
const DRAFT_KEY = "callbackd-draft";
function storedDraft() {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY));
    return typeof d?.url === "string" && typeof d?.text === "string" ? d : EMPTY_DRAFT;
  } catch {
    return EMPTY_DRAFT;
  }
}

export default function App() {
  const [step, setStep] = useState("input");
  const [job, setJob] = useState(null);
  const [mode, setMode] = useState(null);
  const [currentStep, setCurrentStep] = useState("reading");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState(null);
  const [demoOnly, setDemoOnly] = useState(false);
  const [draft, setDraft] = useState(storedDraft);

  useEffect(() => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage is off: the draft stays in memory */ }
  }, [draft]);
  const [limitReached, setLimitReached] = useState(false);
  const [botRefused, setBotRefused] = useState(false);
  const run = useRef(0);

  function startDemo(d) {
    setDemo(d);
    setError("");
    if (d.handoff || d.scrape) setStep("demo-intro");
    else playDemo(d);
  }

  async function playDemo(d) {
    const id = ++run.current;
    setMode(d.mode);
    setStep("loading");
    const steps = d.mode === "deep" ? DEEP_REPLAY : QUICK_REPLAY;
    for (const s of steps) {
      if (run.current !== id) return;
      setCurrentStep(s);
      await new Promise((done) => setTimeout(done, REPLAY_STEP_MS));
    }
    if (run.current !== id) return;
    setJob({ title: d.result.posting_title, company: d.result.posting_company });
    setResult(d.result);
    setStep("results");
  }

  async function handleRun(j, m, provider, turnstileToken) {
    setDemo(null);
    setJob(j);
    setMode(m);
    setCurrentStep("reading");
    setStep("loading");
    setError("");
    setLimitReached(false);
    setBotRefused(false);

    const endpoint = m === "deep" ? "/api/deepresearch" : "/api/quickcheck";

    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobDescription: j.jobDescription,
          company: j.company,
          title: j.title,
          ...(provider ? { provider } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      if (!r.ok || !r.body) {
        let msg = "Analysis failed. Try again.";
        try {
          const data = await r.json();
          // Only text is shown: the firewall's own 429 has an object in "error" (#431).
          if (typeof data.error === "string" && data.error) msg = data.error;
          if (data.demo) setDemoOnly(true);
          if (data.botCheck) setBotRefused(true);
        } catch {
          // ignore
        }
        if (r.status === 429) setLimitReached(true);
        setError(msg);
        setStep("input");
        return;
      }

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalResult = null;
      let streamError = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const evt of events) {
          const dataLines = evt
            .split("\n")
            .filter((l) => l.startsWith("data: "));
          for (const line of dataLines) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "step") {
                setCurrentStep(data.step);
              } else if (data.type === "result") {
                finalResult = data.result;
              } else if (data.type === "error") {
                streamError = data.error || "Analysis failed.";
                if (data.limit) setLimitReached(true);
              }
            } catch {
              // ignore malformed event
            }
          }
        }
      }

      if (streamError) {
        setError(streamError);
        setStep("input");
        return;
      }

      if (!finalResult) {
        setError("No result received from server.");
        setStep("input");
        return;
      }

      const looksUnknown = (v) =>
        !v || /^(unknown|untitled.*)$/i.test(String(v).trim());
      setJob({
        ...j,
        title:
          looksUnknown(j.title) && finalResult.posting_title
            ? finalResult.posting_title
            : j.title,
        company:
          looksUnknown(j.company) && finalResult.posting_company
            ? finalResult.posting_company
            : j.company,
      });
      setResult(finalResult);
      setStep("results");
    } catch {
      setError("Network error. Try again.");
      setStep("input");
    }
  }

  function reset() {
    run.current++;
    setDemo(null);
    setDraft(EMPTY_DRAFT);
    setStep("input");
    setJob(null);
    setMode(null);
    setResult(null);
    setError("");
  }

  return (
    <div className="min-h-full">
      <header className="border-b border-zinc-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <button
            onClick={reset}
            className="text-xl font-bold text-zinc-900 tracking-tight"
          >
            Callbackd
          </button>
          <div className="text-xs text-zinc-500">
            Job posting legitimacy analyzer
          </div>
        </div>
      </header>

      <main className="px-6 py-10">
        {step === "input" && (
          <div className="text-center mb-8 max-w-2xl mx-auto">
            <h1 className="text-3xl font-bold text-zinc-900 mb-2">
              Is this job legit?
            </h1>
            <p className="text-zinc-600">
              Paste a URL or the job text, then pick how thorough you want the
              analysis. Nine legitimacy categories, traffic-light scored.
            </p>
          </div>
        )}

        {error && step === "input" && limitReached && (
          <div role="status" className="max-w-2xl mx-auto mb-4 text-sm text-sky-900 bg-sky-50 border border-sky-200 rounded-md p-3">
            Today's free checks have run out. Want to keep going? Use your own AI subscription:{" "}
            <a href="/skill" className="font-medium underline">download the skill here</a>. Or{" "}
            <button type="button" onClick={() => startDemo(DEMOS.find((d) => d.id === "d3-deep-high-risk"))} className="font-medium underline">
              see an example
            </button>
            .
          </div>
        )}

        {error && step === "input" && botRefused && (
          <div role="status" className="max-w-2xl mx-auto mb-4 text-sm text-sky-900 bg-sky-50 border border-sky-200 rounded-md p-3">
            {error}{" "}
            <button type="button" onClick={() => startDemo(DEMOS.find((d) => d.id === "d1-quick-legitimate"))} className="font-medium underline">
              See an example
            </button>
          </div>
        )}

        {error && step === "input" && !limitReached && !botRefused && (
          <div className="max-w-2xl mx-auto mb-4 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-md p-3">
            {error}
          </div>
        )}

        {step === "input" && <DemoPicker onPick={startDemo} highlight={demoOnly} />}
        {step === "input" && <JobInput onSubmit={handleRun} draft={draft} onDraft={setDraft} onDeepExample={() => startDemo(DEMOS.find((d) => d.id === "d3-deep-high-risk"))} onExample={() => startDemo(DEMOS.find((d) => d.id === "d1-quick-legitimate"))} />}
        {step === "demo-intro" && demo && (
          <DemoIntro demo={demo} onContinue={() => playDemo(demo)} />
        )}
        {step === "loading" && (
          <LoadingState mode={mode} currentStep={currentStep} />
        )}
        {step === "results" && (
          <Results result={result} job={job} onReset={reset} example={demo} />
        )}
      </main>

      {/* Below sm the separators hide and the items wrap whole, so no line ends with a lone "·" (PR #46 notes 2, 6). */}
      <footer className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-6 text-xs text-zinc-400 py-8">
        <span className="whitespace-nowrap">Phase 1 · Legitimacy Analyzer</span>
        <span className="hidden sm:inline">·</span>
        <a
          href="/presentation/"
          className="whitespace-nowrap hover:text-zinc-900 underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          Presentation
        </a>
        <span className="hidden sm:inline">·</span>
        <a href="/skill" className="whitespace-nowrap hover:text-zinc-900 underline">
          Get the skill
        </a>
        <span className="hidden sm:inline">·</span>
        <span className="whitespace-nowrap">v{APP_VERSION}</span>
      </footer>
    </div>
  );
}
