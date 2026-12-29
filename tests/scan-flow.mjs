import { installTab } from "./share-fixture.mjs";
import { sample } from "./scan-examples.mjs";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { once } from "node:events";
import { pilot } from "./pilot-fixture.mjs";
const mock = pilot();
mock.server.listen(0, "127.0.0.1");
await once(mock.server, "listening");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const origin = "http://localhost:" + mock.server.address().port;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 180));
  });
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      (!r.url().startsWith(origin + "/") ||
        (r.url().includes("/api/") &&
          !(r.method() === "GET" && r.url() === origin + "/api/session")))
    )
      errors.push("unexpected traffic");
  });
  const press = (label) => page.getByLabel(label, { exact: true }).click();
  const see = (text) =>
    page.getByText(text, { exact: true }).first().waitFor({ state: "visible" });
  const snap = async (name) => {
    await page.waitForTimeout(400);
    if (process.env.MEALMATH_SHOTS)
      await page.screenshot({
        path: process.env.MEALMATH_SHOTS + "/" + name + ".png",
      });
  };
  await page.addInitScript(installTab, sample);
  try {
    await page.context().setOffline(true);
    await page.goto(pathToFileURL("dist/MealMath-Demo.html").href);
    await see("Scan offer");
    await press("Scan offer");
    await snap("scan");

    await see("Kanda Poha · ₹120");
    await press("Confirm and compare");
    await see("₹36");
    await see("₹60");
    await snap("results");
    await press("Clear scan");
    const share = () => press("Scan offer");
    await page.evaluate(
      () => (window.lines = ["80% OFF UP TO RS 160 ABOVE RS 199"]),
    );
    await share();
    await see("Scan menu");
    assert.equal(await page.evaluate(() => window.track.readyState), "ended");
    await page.evaluate(() => (window.lines = ["Poha Rs 120", "Idli Rs 80"]));
    await press("Scan menu");
    await see("Poha · ₹120");
    await press("Confirm and compare");
    await see("₹40");
    await press("Clear scan");
    await page.evaluate(() => {
      window.surface = "window";
      window.lines = ["80% OFF UP TO RS 160 ABOVE RS 199"];
    });
    await share();
    await see("Scan menu");
    await press("Clear scan");
    await page.evaluate(() => (window.surface = "monitor"));
    await share();
    await see(
      "Choose a single browser tab or window. Full displays are unsupported.",
    );
    assert.equal(await page.evaluate(() => window.track.readyState), "ended");
    await page.evaluate(() => (window.surface = "denied"));
    await share();
    await see("Scan cancelled. Nothing was added.");

    await see("Scan offer");
    console.log(
      "Offline OCR, review, mock share, track cleanup, second frame, full monitor rejection and denial passed",
    );
    await page.context().setOffline(false);
    await page.goto(origin);
    await press("Scan offer");

    await see("Kanda Poha · ₹120");
    await press("Confirm and compare");
    await see("₹36");

    assert.deepEqual(errors, []);
    console.log("Local CSP and no scanner API traffic passed");
  } catch (e) {
    console.error((await page.locator("body").innerText()).slice(-800));
    throw e;
  }
} finally {
  await browser.close();
  mock.server.close();
}
