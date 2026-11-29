import { test } from "node:test";
import assert from "node:assert/strict";

import * as skill from "../skill/callbackd/scripts/lookups.mjs";
import { assertSafeUrl } from "../api/_lib.js";
import { TOOL_IMPLS } from "../api/deepresearch.js";

const URLS = [
  "http://127.0.0.1/", "http://10.1.2.3/", "http://172.16.0.1/", "http://172.31.255.1/", "http://172.32.0.1/",
  "http://192.168.1.1/", "http://169.254.169.254/latest/meta-data/", "http://100.64.0.1/", "http://100.128.0.1/",
  "http://0.0.0.0/", "http://[::1]/", "http://[::]/", "http://[fd00::1]/", "http://[fc00::1]/", "http://[fe80::1]/",
  "http://[::ffff:127.0.0.1]/", "http://[::ffff:8.8.8.8]/", "https://8.8.8.8/x", "https://[2001:4860:4860::8888]/",
  "http://localhost/", "file:///etc/passwd", "ftp://8.8.8.8/", "not a url",
];

test("the skill's SSRF guard blocks exactly what the website's guard blocks", async () => {
  for (const url of URLS) {
    const site = await assertSafeUrl(url);
    const mine = await skill.assertSafeUrl(url);
    assert.equal(mine === null, site === null, url);
  }
});

test("the skill's lookups return what the website's lookups return, where no network is needed", async () => {
  const cases = [
    ["lookup_domain_registration", {}], ["lookup_domain_registration", { domain: "nodot" }],
    ["lookup_wayback_history", {}], ["lookup_wayback_history", { url: "  " }],
    ["fetch_url_headers", { url: "http://169.254.169.254/latest/meta-data/" }], ["fetch_url_headers", { url: "http://localhost/" }],
  ];
  for (const [name, input] of cases) assert.deepEqual(await skill.LOOKUPS[name](input), await TOOL_IMPLS[name](input), `${name} ${JSON.stringify(input)}`);
  assert.deepEqual(Object.getOwnPropertyNames(skill.LOOKUPS).sort(), Object.getOwnPropertyNames(TOOL_IMPLS).sort());
});
