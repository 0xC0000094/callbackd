import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import axios from "axios";

import * as site from "../api/_lib.js";
import * as skill from "../skill/callbackd/scripts/lookups.mjs";
import { execFileSync } from "node:child_process";
import net from "node:net";
import { isPrivateIp, pinnedLookup } from "../skill/callbackd/scripts/address-guard.mjs";

const real = { lookup: dns.lookup, adapter: axios.defaults.adapter, https: https.request, http: http.request, fetch: globalThis.fetch };
afterEach(() => {
  dns.lookup = real.lookup;
  axios.defaults.adapter = real.adapter;
  https.request = real.https;
  http.request = real.http;
  globalThis.fetch = real.fetch;
});

// DNS rebinding: the first answer for the name is public (it passes the check), and every later answer is private.
function rebindingResolver() {
  let calls = 0;
  dns.lookup = async () => (++calls === 1 ? [{ address: "93.184.215.14", family: 4 }] : [{ address: "127.0.0.1", family: 4 }]);
  return () => calls;
}

// What an HTTP client connects to: the pinned lookup when the request has one, or else its own new DNS lookup. Node's
// connect asks for one address ({}) or, with autoSelectFamily (the default in Node 24), for all ({ all: true }); a
// private address in either answer would be reached.
async function connectAddress(host, lookup) {
  if (!lookup) return (await dns.lookup(host, { all: true }))[0].address;
  const one = await new Promise((resolve) => lookup(host, {}, (err, address) => resolve(address)));
  const all = await new Promise((resolve) => lookup(host, { all: true }, (err, list) => resolve(list)));
  return [one, ...all.map((a) => a.address)].find((a) => isPrivateIp(a)) || one;
}

test("the website connects to the address that it checked, not to a second DNS answer", async () => {
  const lookups = rebindingResolver();
  let connected;
  axios.defaults.adapter = async (config) => {
    const agent = config.url.startsWith("https:") ? config.httpsAgent : config.httpAgent;
    connected = await connectAddress(new URL(config.url).hostname, agent?.options?.lookup);
    return { status: 200, statusText: "OK", headers: {}, data: "", config, request: {} };
  };
  await site.safeFetch("https://rebind.example/jobs", { method: "head" });
  assert.equal(isPrivateIp(connected), false, `the website connected to ${connected}`);
  assert.equal(lookups(), 1);
});

test("the skill connects to the address that it checked, not to a second DNS answer", async () => {
  const lookups = rebindingResolver();
  let connected;
  const fakeRequest = (options, onResponse) => {
    const req = {
      on: () => req,
      destroy: () => {},
      end: async () => {
        connected = await connectAddress(options.hostname, options.lookup);
        onResponse({ statusCode: 200, headers: {}, resume: () => {} });
      },
    };
    return req;
  };
  https.request = fakeRequest;
  http.request = fakeRequest;
  // A client with no pinned lookup, such as the global fetch, resolves the name again.
  globalThis.fetch = async (url) => {
    connected = await connectAddress(new URL(url).hostname, undefined);
    return new Response(null, { status: 200 });
  };
  const result = await skill.LOOKUPS.fetch_url_headers({ url: "https://rebind.example/jobs" });
  assert.equal(result.ok, true);
  assert.equal(isPrivateIp(connected), false, `the skill connected to ${connected}`);
  assert.equal(lookups(), 1);
});

test("the pinned lookup answers later, never at once, and only with checked addresses, IPv4 first", async () => {
  const lookup = pinnedLookup([{ address: "93.184.215.14", family: 4 }, { address: "2606:2800:21f:cb07:6820:80da:af6b:8b2c", family: 6 }]);
  let early = true;
  const one = new Promise((resolve) => lookup("h", {}, (err, address, family) => resolve({ early, address, family })));
  const all = new Promise((resolve) => lookup("h", { all: true }, (err, list) => resolve({ early, list })));
  early = false;
  assert.deepEqual(await one, { early: false, address: "93.184.215.14", family: 4 });
  const got = await all;
  assert.equal(got.early, false);
  assert.deepEqual(got.list.map((a) => a.address), ["93.184.215.14", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"]);
});

// The crash needs a machine where an IPv6 connect fails at once, as on this one and on most CI runners.
async function ipv6FailsAtOnce() {
  return new Promise((resolve) => {
    const s = net.connect({ host: "2001:4860:4860::8888", port: 80, family: 6, timeout: 1500 });
    s.on("error", (e) => resolve(e.code === "ENETUNREACH" || e.code === "EHOSTUNREACH" || e.code === "EADDRNOTAVAIL"));
    s.on("connect", () => { s.destroy(); resolve(false); });
    s.on("timeout", () => { s.destroy(); resolve(false); });
  });
}

test("a host with only an IPv6 address and no IPv6 route gives an error, not a crash, in both guards", async (t) => {
  if (!(await ipv6FailsAtOnce())) return t.skip("this machine has an IPv6 route");
  const out = execFileSync(process.execPath, [new URL("./fixtures/ipv6-only-host.mjs", import.meta.url).pathname], { encoding: "utf8", timeout: 20000 });
  assert.match(out, /^website: handled /m);
  assert.match(out, /^skill: \{"ok":false/m);
});

