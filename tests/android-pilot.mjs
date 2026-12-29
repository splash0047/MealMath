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
  page.setDefaultTimeout(30000);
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
    window.stages = [];
    window.MealMathOutlet = { take: () => window.outlet || "" };
    window.cancelled = [];
    window.MealMathFrame = {
      progress: (value) => window.stages.push(value),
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
  await see("Scan offer");
  assert.equal(await page.evaluate(() => window.keys.length), 0);
  await press("Scan offer");
  await press("Cancel scan");
  assert.deepEqual(
    await page.evaluate(() => window.cancelled),
    await page.evaluate(() => window.keys),
  );
  await press("Scan offer");
  await page.evaluate(() => window.postMessage(window.keys[1] + ":", "*"));
  await see("Scan cancelled. Nothing was added.");
  await press("Scan offer");
  assert.equal(await page.evaluate(() => new Set(window.keys).size), 3);
  await page.evaluate(
    (data) => window.postMessage(window.keys[0] + ":" + data, "*"),
    frame.toString("base64"),
  );
  await page.waitForTimeout(180);
  await see("Cancel scan");
  await page.evaluate((data) => {
    const send = (x) => window.postMessage(window.keys[2] + ":" + x, "*");
    send("!waiting");
    for (let i = 0; i < data.length; i += 4096)
      send("+" + data.slice(i, i + 4096));
    send("=");
  }, frame.toString("base64"));
  try {
    await see("Poha · ₹120");
    await press("Confirm and compare");
    await see("₹40");
    await press("Clear scan");
    await see("Scan offer");
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(-650), errors);
    throw e;
  }
  await press("Scan offer");
  await page.evaluate(() => {
    window.postMessage(window.keys[3] + ":+!blank", "*");
    window.postMessage(window.keys[3] + ":=", "*");
  });
  await see(
    "The shared screen was blank or protected. Sharing has stopped. Try again with a visible offer.",
  );
  assert.deepEqual(await page.evaluate(() => window.stages), [
    "reading",
    "extracted",
    "review",
  ]);
  const shareLink = (link) =>
    page.evaluate((value) => {
      window.outlet = value;
      window.dispatchEvent(new Event("mealmath-outlet"));
    }, link);
  await shareLink("https://www.swiggy.com/");
  await see(
    "This link doesn’t identify a restaurant. Share its full ordering link.",
  );
  await shareLink(
    "https://www.zomato.com/pune/sample-kitchen/order?tracking=ignored",
  );
  await see("Zomato · sample kitchen");
  await press("Remove link");
  assert.equal(await page.getByText("Zomato · sample kitchen").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Android host simulation passed: idle, cancel, denial, stale response, JPEG recognition, ₹40 result and clear.",
  );
} finally {
  await browser.close();
}
