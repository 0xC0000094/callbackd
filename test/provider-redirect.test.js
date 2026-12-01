// A provider's redirect never carries a key to another host (#489 item 2). Two local servers: the first one answers 307
// to the second one.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { PROVIDERS, callProvider } from "../api/_providers.js";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const listen = (onRequest) => new Promise((done) => {
  const s = createServer(onRequest);
  s.listen(0, "127.0.0.1", () => done({ s, base: `http://127.0.0.1:${s.address().port}/` }));
});

for (const [id, p] of Object.entries(PROVIDERS)) {
  test(`${id}: a redirect to another host gets no request and no key`, async () => {
    const reached = [], first = [];
    const other = await listen((req, res) => { reached.push(req.headers); res.end("{}"); });
    const provider = await listen((req, res) => { first.push(req.headers); res.writeHead(307, { location: other.base }); res.end(); });
    globalThis.fetch = (url, init) => realFetch(provider.base, init); // the real fetch, with the app's own options
    try {
      await assert.rejects(callProvider(id, { system: "s", user: "u" }, { [p.envKey]: "FAKE-KEY" }), /provider not reached \(network\)/);
      assert.equal(first.length, 1);
      assert.ok(JSON.stringify(first).includes("FAKE-KEY"), "the provider itself gets the key");
      assert.equal(reached.length, 0, "the second host got a request");
    } finally {
      for (const x of [other, provider]) { x.s.closeAllConnections(); x.s.close(); }
    }
  });
}
