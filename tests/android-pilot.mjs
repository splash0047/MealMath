// Run the actual embedded HTML and OCR engine. Simulate only Android's frame bridge.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const csp = readFileSync("pilot-android/PilotActivity.kt", "utf8").match(
  /private const val POLICY = "([^"]+)"/,
)[1];
const entry = "https://appassets.androidplatform.net/index.html";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  page.setDefaultTimeout(15000);
  await page.goto(pathToFileURL("pilot-android/MealMath-Poha.html").href);
  const frame = await page.screenshot({ type: "jpeg", quality: 93 });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 100));
  });
  await page.route("**/*", (route) => {
    if (route.request().url() !== entry) {
      errors.push("unexpected request");
      return route.abort();
    }
    const html = readFileSync("dist/MealMath-Demo.html", "utf8").replace(
      "<head>",
      '<head><meta http-equiv="Content-Security-Policy" content="' + csp + '">',
    );
    return route.fulfill({
      body: html,
      contentType: "text/html; charset=utf-8",
    });
  });
  await page.addInitScript(() => {
    window.keys = [];
    window.cancelled = [];
    window.MealMathFrame = {
      request: (key) => window.keys.push(key),
      cancel: (key) => window.cancelled.push(key),
    };
  });
  await page.goto(entry);
  const press = (label) => page.getByLabel(label, { exact: true }).click();
  const see = (label) =>
    page
      .getByText(label, { exact: true })
      .first()
      .waitFor({ state: "visible" });
  await press("Scan offer");
  await see("Share one app");
  assert.equal(await page.evaluate(() => window.keys.length), 0);
  await press("Share one app");
  await press("Cancel scan");
  assert.deepEqual(
    await page.evaluate(() => window.cancelled),
    await page.evaluate(() => window.keys),
  );
  await press("Share one app");
  await page.evaluate(() => window.postMessage(window.keys[1] + ":", "*"));
  await see("Scan cancelled. Nothing was added.");
  await press("Share one app");
  assert.equal(await page.evaluate(() => new Set(window.keys).size), 3);
  await page.evaluate(
    (data) => window.postMessage(window.keys[0] + ":" + data, "*"),
    frame.toString("base64"),
  );
  await page.waitForTimeout(180);
  await see("Cancel scan");
  await page.evaluate(
    (data) => window.postMessage(window.keys[2] + ":" + data, "*"),
    frame.toString("base64"),
  );
  try {
    await see("Poha · ₹120");
    await press("Confirm and compare");
    await see("₹40");
    await press("Clear scan");
    await see("Share one app");
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(-650), errors);
    throw e;
  }
  assert.deepEqual(errors, []);
  console.log(
    "Android host simulation passed: idle, cancel, denial, stale response, JPEG recognition, ₹40 result and clear.",
  );
} finally {
  await browser.close();
}
