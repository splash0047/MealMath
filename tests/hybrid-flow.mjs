import { installTab } from "./share-fixture.mjs";
import { pohaPair } from "./scan-examples.mjs";
// Integration check requires the real pinned GGUF and llama-server. No mock inference.
import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { startModel } from "../server/hybrid.mjs";
import { buildServer } from "../server/index.mjs";

const model = await startModel();
const server = buildServer({ enabled: false }, { extract: model.extract });
let browser;
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://localhost:" + server.address().port;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(170000);
  const sent = [],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (["http:", "https:"].includes(url.protocol) && url.origin !== origin)
      errors.push("external traffic");
    if (req.method() === "POST") {
      assert.equal(url.pathname, "/api/offers/extract");
      sent.push(req.postDataJSON());
    }
  });
  const press = (s) => page.getByLabel(s, { exact: true }).click();
  try {
    await page.addInitScript(installTab, pohaPair);
    await page.goto(origin);
    await press("Scan offer");

    await page.getByText("Confirm and compare", { exact: true }).waitFor();
    const review = await page.locator("body").innerText();
    assert.doesNotMatch(review, /fallback rules/i);
    assert.equal(sent.length, 2);
    assert.ok(
      sent.every(
        (row) =>
          Object.keys(row).join() === "source" &&
          !/poha|idli|dosa/i.test(row.source),
      ),
    );
    await press("Confirm and compare");
    await page.getByText("₹40", { exact: true }).first().waitFor();
    const text = await page.locator("body").innerText();
    assert.ok(
      text.includes("Poha + Idli") &&
        text.includes("₹59.70") &&
        text.indexOf("Poha + Idli") < text.indexOf("Poha + Dosa"),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Real Qwen + OCR passed. ₹200 − ₹160 = ₹40, ahead of ₹199 − ₹139.30 = ₹59.70. Two banner-only requests.",
    );
    if (process.env.MEALMATH_SHOTS)
      await page.screenshot({
        path: process.env.MEALMATH_SHOTS + "/hybrid.png",
      });
  } catch (error) {
    console.error((await page.locator("body").innerText()).slice(-860), errors);
    throw error;
  }
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
  model.stop();
}
