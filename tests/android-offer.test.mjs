import { test } from "node:test";
import assert from "node:assert/strict";
import { androidExtractor } from "../src/scan/androidOffer.ts";
import { readOffers, compare } from "../src/scan/parse.ts";
import { pohaPair } from "./scan-examples.mjs";

test("Android accepts only correlated, validated results and cancels pending inference", async () => {
  const host = new EventTarget();
  const requests = [],
    cancelled = [];
  const reply = (key, data) =>
    host.dispatchEvent(
      new MessageEvent("message", {
        data: "terms:" + key + ":" + JSON.stringify(data),
      }),
    );
  host.location = { href: "https://example.org" };
  host.MealMathOffers = {
    extract(key, source) {
      requests.push({ key, source });
    },
    cancel(key) {
      cancelled.push(key);
    },
  };
  globalThis.window = host;
  try {
    assert.equal(androidExtractor(), undefined);
    host.location.href = "https://appassets.androidplatform.net/index.html";
    const run = androidExtractor();
    const job = new AbortController();
    assert.equal(await run("card 123456", job.signal), null);
    assert.equal(requests.length, 0);
    const stop = new AbortController();
    const pending = run(pohaPair[0], stop.signal);
    stop.abort();
    await assert.rejects(pending);
    assert.deepEqual(cancelled, [requests[0].key]);
    const read = readOffers(pohaPair.join("\n"), job.signal, run);
    reply(requests[0].key, { percent: 80, discount: 160, minimum: 199 });
    reply(requests[1].key, { percent: 80, discount: 199, minimum: 160 });
    await new Promise((resolve) => setImmediate(resolve));
    reply(requests[2].key, { percent: 70, discount: 140, minimum: 149 });
    const result = await read;
    assert.deepEqual(result.methods, ["rules", "local AI"]);
    assert.equal(
      compare(result, 0).scenarios[0].ifEligibleBeforeFeesPaise,
      4000,
    );
    assert.ok(requests.every(({ source }) => !/(poha|idli|dosa)/.test(source)));
    assert.equal(new Set(requests.map((r) => r.key)).size, 3);
  } finally {
    delete globalThis.window;
  }
});
