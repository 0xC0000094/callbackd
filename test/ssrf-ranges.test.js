import { test } from "node:test";
import assert from "node:assert/strict";

import * as site from "../api/_lib.js";
import * as skill from "../skill/callbackd/scripts/lookups.mjs";

// One sample address for each refused range, written out here and not taken from the shared list, so that removing
// a range from the list fails this test.
const REFUSED = {
  "0.0.0.0/8": "0.1.2.3",
  "10.0.0.0/8": "10.200.0.1",
  "100.64.0.0/10": "100.127.255.254",
  "127.0.0.0/8": "127.0.0.2",
  "169.254.0.0/16": "169.254.169.254",
  "172.16.0.0/12": "172.31.0.1",
  "192.0.0.0/24": "192.0.0.170",
  "192.0.2.0/24": "192.0.2.10",
  "192.168.0.0/16": "192.168.4.4",
  "198.18.0.0/15": "198.19.255.1",
  "198.51.100.0/24": "198.51.100.7",
  "203.0.113.0/24": "203.0.113.9",
  "224.0.0.0/4": "239.255.255.250",
  "240.0.0.0/4": "255.255.255.255",
  "::/96 (IPv4-compatible)": "::127.0.0.1",
  "::/128 and ::1": "::1",
  "::ffff:0:0/96 (IPv4-mapped)": "::ffff:8.8.8.8",
  "64:ff9b::/96 (NAT64)": "64:ff9b::a00:1",
  "64:ff9b:1::/48 (local NAT64)": "64:ff9b:1:abcd::1",
  "2001::/32 (Teredo)": "2001:0:4136:e378:8000:63bf:3fff:fdd2",
  "2002::/16 (6to4)": "2002:7f00:1::1",
  "2001:db8::/32": "2001:db8:1::5",
  "fc00::/7": "fdab::1",
  "fe80::/10": "febf::1",
  "fec0::/10": "fec0::1",
  "ff00::/8": "ff02::1",
};
const ALLOWED = ["8.8.8.8", "1.1.1.1", "100.128.0.1", "198.20.0.1", "223.255.255.1", "2001:4860:4860::8888", "2606:4700:4700::1111", "2003::1"];

const url = (ip) => (ip.includes(":") ? `http://[${ip}]/` : `http://${ip}/`);

for (const [range, ip] of Object.entries(REFUSED)) {
  test(`both guards refuse ${range} (${ip})`, async () => {
    assert.equal(await site.assertSafeUrl(url(ip)), null, "website");
    assert.equal(await skill.assertSafeUrl(url(ip)), null, "skill");
  });
}

test("both guards allow public addresses next to the refused ranges", async () => {
  for (const ip of ALLOWED) {
    assert.ok(await site.assertSafeUrl(url(ip)), `website: ${ip}`);
    assert.ok(await skill.assertSafeUrl(url(ip)), `skill: ${ip}`);
  }
});
