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
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 180));
  });
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      (!r.url().startsWith(origin + "/") || r.url().includes("/api/"))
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
  await page.addInitScript(() => {
    window.surface = "browser";
    window.draw = (lines) => {
      const c = document.createElement("canvas");
      c.width = 1150;
      c.height = 280;
      const g = c.getContext("2d");
      g.fillStyle = "white";
      g.fillRect(0, 0, 1150, 280);
      g.font = "bold 46px Arial";
      g.fillStyle = "black";
      lines.forEach((s, i) => g.fillText(s, 30, 62 + 80 * i));
      return c;
    };
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getDisplayMedia: async (options) => {
          if (options.audio !== false) throw Error();
          if (window.surface === "denied")
            throw new DOMException("denied", "NotAllowedError");
          const c = window.draw(["80% OFF UP TO RS 160 ABOVE RS 199"]);
          const stream = c.captureStream(10);
          window.track = stream.getTracks()[0];
          window.track.getSettings = () => ({ displaySurface: window.surface });
          return stream;
        },
      },
    });
  });
  try {
    await page.context().setOffline(true);
    await page.goto(pathToFileURL("dist/MealMath-Demo.html").href);
    await press("Scan offer");
    await see("Try a poha scan");
    await snap("scan");
    await press("Try a poha scan");
    await see("Kanda Poha · ₹120");
    await press("Confirm and compare");
    await see("₹36");
    await see("₹60");
    await snap("results");
    await press("Clear scan");
    const share = () => press("Share one tab or window");
    await share();
    await see("Choose menu image");
    assert.equal(await page.evaluate(() => window.track.readyState), "ended");
    const chooser = page.waitForEvent("filechooser");
    await press("Choose menu image");
    const base = await page.evaluate(
      () =>
        window.draw(["Poha Rs 120", "Idli Rs 80"]).toDataURL().split(",")[1],
    );
    await (
      await chooser
    ).setFiles({
      name: "menu.png",
      mimeType: "image/png",
      buffer: Buffer.from(base, "base64"),
    });
    await see("Poha · ₹120");
    await press("Confirm and compare");
    await see("₹40");
    await press("Clear scan");
    await page.evaluate(() => (window.surface = "window"));
    await share();
    await see("Choose menu image");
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
    await press("Close dialog");
    await press("Scan offer");
    await see("Try a poha scan");
    console.log(
      "Offline OCR, review, mock share, track cleanup, second image, full monitor rejection and denial passed",
    );
    await page.context().setOffline(false);
    await page.goto(origin);
    await press("Scan offer");
    await press("Try a poha scan");
    await see("Kanda Poha · ₹120");
    await press("Confirm and compare");
    await see("₹36");
    await press("Close dialog");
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
