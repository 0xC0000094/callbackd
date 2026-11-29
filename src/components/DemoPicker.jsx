import { useState } from "react";
import { DEMOS } from "../demo/index.js";
import { JOB_BOARD_MESSAGE } from "../jobBoards.js";

export default function DemoPicker({ onPick, highlight }) {
  const [id, setId] = useState("");
  return (
    <div
      className={`max-w-2xl mx-auto mb-8 rounded-xl border p-4 ${
        highlight ? "border-sky-300 bg-sky-50" : "border-zinc-200 bg-white"
      }`}
    >
      <label htmlFor="demo-picker" className="block text-sm font-medium text-zinc-900 mb-1">
        Try an example
      </label>
      <p className="text-xs text-zinc-500 mb-3">
        Saved results from real runs on fictional postings. No live analysis runs.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          id="demo-picker"
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
        >
          <option value="">Choose an example…</option>
          {DEMOS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!id}
          onClick={() => onPick(DEMOS.find((d) => d.id === id))}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Show example
        </button>
      </div>
    </div>
  );
}

export function DemoIntro({ demo, onContinue }) {
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <ExampleLabel />
      {demo.handoff && (
        <>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="text-xs uppercase tracking-wide text-zinc-500 mb-2">
              Callbackd browser extension
            </div>
            <div className="text-xs text-zinc-500 break-all mb-2">{demo.handoff.url}</div>
            <p className="text-sm text-zinc-700 line-clamp-3">{demo.handoff.text.slice(0, 400)}</p>
            <div className="text-xs text-zinc-500 mt-2">
              {demo.handoff.text.length} characters captured from the page
            </div>
          </div>
          <div className="text-sm text-sky-800 bg-sky-50 border border-sky-200 rounded-md p-3">
            Loaded from the Callbackd browser extension. Run the Quick Check below.
          </div>
        </>
      )}
      {demo.scrape && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-zinc-500 mb-1">Job posting URL</div>
          <div className="text-sm text-zinc-900 break-all mb-3">{demo.url}</div>
          <div className="text-xs uppercase tracking-wide text-zinc-500 mb-1">Read from the page</div>
          <div className="text-sm font-medium text-zinc-900">
            {demo.scrape.title} · {demo.scrape.company}
          </div>
        </div>
      )}
      {demo.scrape && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-zinc-500 mb-1">A job board URL instead</div>
          <div className="text-sm text-zinc-700 mb-2">A LinkedIn, Indeed, or Glassdoor job page gets this answer, before any request:</div>
          <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">{JOB_BOARD_MESSAGE}</div>
        </div>
      )}
      <button
        type="button"
        onClick={onContinue}
        className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white"
      >
        Run Quick Check
      </button>
    </div>
  );
}

export function ExampleLabel({ demo }) {
  return (
    <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
      <span className="font-semibold">Example.</span>{" "}
      {demo
        ? `A saved result from a real run on ${demo.made.date}. No live analysis ran, and the company is fictional.`
        : "A saved example with a fictional company. No live analysis runs."}
      {demo?.note && <span className="block mt-1">{demo.note}</span>}
      {demo?.made?.simulated?.length > 0 && (
        <span className="block mt-1">Simulated: {demo.made.simulated.join("; ")}.</span>
      )}
    </div>
  );
}
