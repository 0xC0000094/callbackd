import { test } from "node:test";
import assert from "node:assert/strict";

import quickcheck from "../api/quickcheck.js";
import deepresearch from "../api/deepresearch.js";

function fakeRes() {
  return {
    statusCode: null, body: null, written: [], headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    setHeader(k, v) { this.headers[k] = v; },
    write(chunk) { this.written.push(chunk); },
    end() {},
  };
}

for (const [name, handler] of [["quickcheck", quickcheck], ["deepresearch", deepresearch]]) {
  test(`${name} without a model key answers in demo mode and starts no stream`, async () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const res = fakeRes();
      await handler({ method: "POST", headers: { origin: "https://callbackd.jamesventura.dev" }, body: { jobDescription: "x".repeat(200) } }, res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.demo, true);
      assert.deepEqual(res.written, []);
      assert.equal(res.headers["Content-Type"], undefined);
    } finally {
      if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
    }
  });
}
