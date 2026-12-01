import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Vercel matches "has" values and sources as whole-string patterns.
const { redirects } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
function redirect(host, path) {
  for (const r of redirects) {
    const m = path.match(new RegExp(`^${r.source}$`));
    if (m && r.has.every((h) => h.type === "host" && new RegExp(`^${h.value}$`).test(host))) return { to: r.destination.replace("$1", m[1]), permanent: r.permanent };
  }
  return null;
}

test("the retired address redirects every path, for good, to the one address", () => {
  for (const path of ["/", "/skill", "/presentation/", "/api/quickcheck", "/a/b.png"]) {
    assert.deepEqual(redirect("callbackd.vercel.app", path), { to: `https://callbackd.jamesventura.dev${path}`, permanent: true });
  }
});

test("no other host is redirected, so there is no loop", () => {
  for (const host of ["callbackd.jamesventura.dev", "callbackd-abc123.vercel.app", "callbackd-git-x-james-projects-32ca6c6d.vercel.app", "xcallbackd.vercel.app", "callbackd.vercel.app.evil.example", "callbackdxvercel.app", "localhost"]) {
    assert.equal(redirect(host, "/skill"), null, host);
  }
});
