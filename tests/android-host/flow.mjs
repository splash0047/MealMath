import { installFrame } from "../share-fixture.mjs";
import { pohaPair } from "../scan-examples.mjs";
import { execFile, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const { APK, OFFSET, HOST_CLASSES, LLAMA_LIBS, JAVA_HOME, CHROMIUM_PATH } =
  process.env;
const entry = "https://appassets.androidplatform.net/index.html";
const policy = readFileSync("pilot-android/PilotActivity.kt", "utf8").match(
  /private const val POLICY = "([^"]+)"/,
)[1];
const html = execFileSync("unzip", ["-p", APK, "assets/index.html"], {
  maxBuffer: 20_000_000,
  encoding: "utf8",
}).replace(
  "<head>",
  '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">',
);
const browser = await chromium.launch({ executablePath: CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(175000);
  const errors = [],
    sources = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    if (route.request().url() === entry)
      return route.fulfill({
        body: html,
        contentType: "text/html; charset=utf-8",
      });
    errors.push("unexpected traffic");
    return route.abort();
  });
  await page.exposeFunction("hostOffer", async (source) => {
    sources.push(source);
    assert.match(source, /^\d+% off up to ₹\d+ above ₹\d+$/);
    const { stdout } = await promisify(execFile)(
      JAVA_HOME + "/bin/java",
      [
        "-cp",
        HOST_CLASSES,
        "app.mealmath.scan.OfferRuntime",
        APK,
        OFFSET,
        source.replaceAll("₹", "rs "),
      ],
      { env: { ...process.env, LD_LIBRARY_PATH: LLAMA_LIBS }, timeout: 76000 },
    );
    console.log("Native proposal", stdout.trim());
    return stdout.trim();
  });
  await page.addInitScript(() => {
    window.MealMathOffers = {
      async extract(key, source) {
        const result = await window.hostOffer(source);
        window.postMessage("terms:" + key + ":" + result, location.origin);
      },
      cancel() {},
    };
  });
  await page.addInitScript(installFrame, pohaPair);
  await page.goto(entry);
  const press = (label) => page.getByLabel(label, { exact: true }).click();
  await press("Scan offer");

  await page.getByText("Confirm and compare", { exact: true }).waitFor();
  assert.equal(sources.length, 2);
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /fallback rules/i,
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
    "Signed APK assets + real OCR + Linux JNI inference passed. Poha + Idli ₹40, Poha + Dosa ₹59.70 before fees.",
  );
} finally {
  await browser.close();
}
