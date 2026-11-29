import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import axios from "axios";
import http from "node:http";
import https from "node:https";

import * as site from "../api/_lib.js";
import * as skill from "../skill/callbackd/scripts/lookups.mjs";

// Both guards resolve names with dns.lookup from node:dns/promises, so the tests replace that one function. The website
// fetches through axios and the skill through the global fetch, so each test replaces those two as well.
const realLookup = dns.lookup;
const realAdapter = axios.defaults.adapter;
const realFetch = globalThis.fetch;
const realHttpsRequest = https.request;
const realHttpRequest = http.request;
afterEach(() => {
  dns.lookup = realLookup;
  axios.defaults.adapter = realAdapter;
  globalThis.fetch = realFetch;
  https.request = realHttpsRequest;
  http.request = realHttpRequest;
});

const GUARDS = [["website", site.assertSafeUrl], ["skill", skill.assertSafeUrl]];

test("a redirect to a private address is checked again and refused, and never requested", async () => {
  const START = "https://8.8.8.8/jobs";
  const PRIVATE = "http://169.254.169.254/latest/meta-data/";

  const siteCalls = [];
  axios.defaults.adapter = async (config) => {
    siteCalls.push(config.url);
    return { status: 302, statusText: "Found", headers: { location: PRIVATE }, data: "", config, request: {} };
  };
  await assert.rejects(site.safeFetch(START, { method: "head" }), /blocked-url/);
  assert.deepEqual(siteCalls, [START], "the website must not request the private address");

  const skillCalls = [];
  const fakeRequest = (options, onResponse) => {
    skillCalls.push(`${options.protocol}//${options.hostname}${options.path}`);
    const req = { on: () => req, destroy: () => {}, end: () => onResponse({ statusCode: 302, headers: { location: PRIVATE }, resume: () => {} }) };
    return req;
  };
  https.request = fakeRequest;
  http.request = fakeRequest;
  const result = await skill.LOOKUPS.fetch_url_headers({ url: START });
  assert.deepEqual(result, { ok: false, reason: "url is not a public host" });
  assert.deepEqual(skillCalls, [START], "the skill must not request the private address");
});

test("a name that resolves to both a public and a private address is refused", async () => {
  dns.lookup = async () => [{ address: "8.8.8.8", family: 4 }, { address: "10.0.0.7", family: 4 }];
  for (const [who, guard] of GUARDS) assert.equal(await guard("https://mixed.example/"), null, who);
  dns.lookup = async () => [{ address: "8.8.8.8", family: 4 }, { address: "fd00::1", family: 6 }];
  for (const [who, guard] of GUARDS) assert.equal(await guard("https://mixed6.example/"), null, `${who} (IPv6)`);
  dns.lookup = async () => [{ address: "8.8.8.8", family: 4 }];
  for (const [who, guard] of GUARDS) assert.ok(await guard("https://public.example/"), `${who} accepts an all-public name`);
});

test("a DNS failure is refused", async () => {
  dns.lookup = async () => { throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }); };
  for (const [who, guard] of GUARDS) assert.equal(await guard("https://nowhere.example/"), null, who);
  dns.lookup = async () => [];
  for (const [who, guard] of GUARDS) assert.equal(await guard("https://empty.example/"), null, `${who} (no address)`);
});

test("a scheme other than http or https is refused", async () => {
  dns.lookup = async () => [{ address: "8.8.8.8", family: 4 }];
  for (const url of ["file:///etc/passwd", "ftp://8.8.8.8/", "javascript:alert(1)", "data:text/html,hi", "gopher://8.8.8.8/", "ws://8.8.8.8/"]) {
    for (const [who, guard] of GUARDS) assert.equal(await guard(url), null, `${who}: ${url}`);
  }
  for (const [who, guard] of GUARDS) assert.ok(await guard("https://8.8.8.8/"), `${who} accepts https`);
});
