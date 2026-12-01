// The bot check's states on the page (#97): every Turnstile failure reaches the page as a state with a reason, and no
// failure gives a token.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TURNSTILE_ACTION } from "../api/_lib.js";
import { botCheckProblem, startBotCheck } from "../src/turnstile.js";

const tick = () => new Promise((done) => setTimeout(done, 0));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
function fakeTurnstile() {
  const api = { options: null, resets: 0, removed: 0, render(el, o) { api.options = o; return "w1"; }, reset() { api.resets++; }, remove() { api.removed++; } };
  return api;
}
function start(over = {}) {
  const states = [];
  const api = fakeTurnstile();
  const control = startBotCheck({ el: {}, siteKey: "k", onState: (s) => states.push(s), load: async () => api, limitMs: 40, ...over });
  return { states, api, control, last: () => states.at(-1) };
}

test("the widget's tokens carry the action that the server requires", async () => {
  const { api, control } = start();
  await tick();
  assert.equal(api.options.action, TURNSTILE_ACTION);
  control.stop();
});

test("a blocked script is a failure with a reason, and Try again loads it again", async () => {
  let blocked = true;
  const api = fakeTurnstile();
  const { last, control } = start({ load: async () => { if (blocked) throw new Error("blocked"); return api; } });
  await tick();
  assert.deepEqual(last(), { status: "failed", reason: "script", code: "" });
  blocked = false;
  control.retry();
  await tick();
  api.options.callback("token-1");
  assert.deepEqual(last(), { status: "passed", token: "token-1" });
  control.stop();
});

test("an error from the widget keeps its code, and Try again resets the widget", async () => {
  const { last, api, control } = start();
  await tick();
  api.options["error-callback"]("110200");
  assert.deepEqual(last(), { status: "failed", reason: "widget", code: "110200" });
  control.retry();
  assert.equal(api.resets, 1);
  assert.equal(last().status, "checking");
  api.options.callback("token-2");
  assert.deepEqual(last(), { status: "passed", token: "token-2" });
  control.stop();
});

test("no answer within the limit is a timeout, also after Try again; a later token still passes", async () => {
  const { last, api, control } = start();
  await wait(70);
  assert.deepEqual(last(), { status: "failed", reason: "timeout", code: "" });
  control.retry();
  await wait(70);
  assert.equal(last().reason, "timeout");
  api.options.callback("late");
  assert.deepEqual(last(), { status: "passed", token: "late" });
  control.stop();
});

test("a box that waits for the visitor never times out by itself, and its own timeout is a failure", async () => {
  const { last, api, control } = start();
  await tick();
  api.options["before-interactive-callback"]();
  await wait(90);
  assert.equal(last().status, "waiting");
  api.options["timeout-callback"]();
  assert.equal(last().reason, "timeout");
  control.stop();
});

test("after-interactive-callback: a token that came first stays; without a token the timer runs again (N1, N2)", async () => {
  const { last, api, control } = start();
  await tick();
  api.options["before-interactive-callback"]();
  api.options.callback("good");
  api.options["after-interactive-callback"]();
  assert.deepEqual(last(), { status: "passed", token: "good" });
  await wait(70);
  assert.deepEqual(last(), { status: "passed", token: "good" });
  api.options["expired-callback"]();
  api.options["before-interactive-callback"]();
  api.options["after-interactive-callback"]();
  assert.equal(last().status, "checking");
  await wait(70);
  assert.equal(last().reason, "timeout");
  control.stop();
});

test("Try again after a hang asks for a fresh load, and the hung one no longer counts", async () => {
  const asked = [];
  const api = fakeTurnstile();
  const { last, control } = start({ load: (fresh) => { asked.push(fresh); return asked.length === 1 ? new Promise(() => {}) : Promise.resolve(api); } });
  await wait(70);
  assert.equal(last().reason, "timeout");
  control.retry();
  await tick();
  assert.deepEqual(asked, [false, true]);
  api.options.callback("tok");
  assert.equal(last().token, "tok");
  control.stop();
});

test("an expired token is gone, and after stop nothing reaches the page", async () => {
  const { last, states, api, control } = start();
  await tick();
  api.options.callback("token-3");
  api.options["expired-callback"]();
  assert.deepEqual(last(), { status: "checking" });
  control.stop();
  assert.equal(api.removed, 1);
  const n = states.length;
  api.options.callback("too late");
  await wait(70);
  assert.equal(states.length, n);
});

test("the note's text names the problem, and an unknown code gets the general text", () => {
  assert.match(botCheckProblem({ reason: "script", code: "" }), /did not load/);
  assert.match(botCheckProblem({ reason: "widget", code: "110200" }), /web address/);
  assert.match(botCheckProblem({ reason: "timeout", code: "" }), /in time/);
  assert.equal(botCheckProblem({ reason: "widget", code: "600010" }), "The bot check did not work.");
});
