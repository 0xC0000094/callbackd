// Cloudflare Turnstile on the page (the owner's decision #332). The site key is public and is read at build time.
// Without it (local development, demo builds), there is no widget, and the page sends no token.
export const TURNSTILE_SITE_KEY = import.meta.env?.VITE_TURNSTILE_SITE_KEY || "";
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// Resolves to window.turnstile. `fresh` asks for the script again while an earlier request still hangs. Its address then
// differs (by the documented onload parameter), because a browser joins a pending request for the same address. Whichever
// script arrives first counts.
let pending = null;
let requests = 0;
export function loadTurnstile(fresh = false) {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (pending && !fresh) return pending.promise;
  const mine = {};
  mine.promise = new Promise((resolve, reject) => Object.assign(mine, { resolve, reject }));
  pending = mine;
  const s = document.createElement("script");
  const n = requests++;
  if (n) window[`onTurnstile${n}`] = () => {};
  s.src = n ? `${SCRIPT}&onload=onTurnstile${n}` : SCRIPT;
  s.async = true;
  const fail = () => {
    if (pending === mine) pending = null;
    s.remove();
    mine.reject(new Error("Turnstile did not load"));
  };
  s.onload = () => (window.turnstile ? (pending ?? mine).resolve(window.turnstile) : fail());
  s.onerror = fail;
  document.head.appendChild(s);
  return mine.promise;
}

// Each token carries this action, and the server refuses a token with another one (TURNSTILE_ACTION in api/_lib.js).
export const BOT_CHECK_ACTION = "quick_check";

// How long the widget may take to show its checkbox or give a token. Time that the visitor takes to tick the box
// does not count.
export const READY_LIMIT_MS = 15000;

// The bot check's states, given to onState:
//   { status: "checking" }            the script loads, or the widget works by itself
//   { status: "waiting" }             the widget waits for the visitor to tick its box
//   { status: "passed", token }       one token, good for one check
//   { status: "failed", reason, code} reason: "script" (did not load), "widget" (Turnstile reported an error, with
//                                     its code), or "timeout". A token that comes later still passes.
// Returns retry() (after a failure, or for a new token after a check) and stop().
export function startBotCheck({ el, siteKey, onState, load = loadTurnstile, limitMs = READY_LIMIT_MS }) {
  let api = null, id, timer, stopped = false, attempt = 0, status = "";
  const set = (state) => {
    clearTimeout(timer);
    if (stopped) return;
    status = state.status;
    if (state.status === "checking") timer = setTimeout(() => set({ status: "failed", reason: "timeout", code: "" }), limitMs);
    onState(state);
  };
  const checking = () => set({ status: "checking" });
  const failed = (reason, code = "") => set({ status: "failed", reason, code: String(code ?? "") });
  async function begin(fresh = false) {
    const mine = ++attempt;
    checking();
    try {
      api = await load(fresh);
    } catch {
      if (mine === attempt) failed("script");
      return;
    }
    if (stopped || mine !== attempt) return;
    try {
      id = api.render(el, {
        sitekey: siteKey,
        action: BOT_CHECK_ACTION,
        callback: (token) => set({ status: "passed", token }),
        "expired-callback": checking,
        "before-interactive-callback": () => set({ status: "waiting" }),
        // It may come after the token: a token that is good stays.
        "after-interactive-callback": () => { if (status !== "passed") checking(); },
        "timeout-callback": () => failed("timeout"),
        "error-callback": (code) => failed("widget", code),
      });
      if (id === undefined) failed("widget");
    } catch {
      failed("widget");
    }
  }
  begin();
  return {
    retry() {
      if (id === undefined) return void begin(true);
      checking();
      api.reset(id);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      if (id !== undefined) api.remove(id);
    },
  };
}

// The note for a failed bot check, in plain words. It never depends on the code alone: an unknown code gets the
// general text.
export const HOSTNAME_NOT_ALLOWED = "110200";
export function botCheckProblem({ reason, code }) {
  if (reason === "script") return "The bot check did not load. An ad blocker, a browser setting, or your network may block it.";
  if (code === HOSTNAME_NOT_ALLOWED) return "The bot check does not work on this web address.";
  if (reason === "timeout") return "The bot check did not finish in time.";
  return "The bot check did not work.";
}
