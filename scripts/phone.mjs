// Developer-only phone viewport. The synthetic transport never enters the app bundle.
import { once } from "node:events";
import { chromium } from "playwright-core";
import { buildServer } from "../server/index.mjs";
import { installTab } from "../tests/share-fixture.mjs";
import { pohaPair } from "../tests/scan-examples.mjs";

const check = process.argv.includes("--check");
const lab = check || process.argv.includes("--lab");
const server = buildServer({ enabled: false });
server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://localhost:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({
    headless: check,
    executablePath: process.env.CHROMIUM_PATH,
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  if (lab) {
    await page.addInitScript(installTab, pohaPair);
    await page.addInitScript(() => {
      window.addEventListener("DOMContentLoaded", () => {
        document.title = "MealMath | Synthetic phone test";
        const badge = document.createElement("div");
        badge.textContent = "Test only · simulated screen share";
        badge.style.cssText =
          "position:fixed;bottom:0;left:0;right:0;background:#332553;color:white;text-align:center;padding:4px;font:13px sans-serif;pointer-events:none;z-index:999999";
        document.body.append(badge);
      });
    });
  }
  await page.goto(origin);
  await page.getByText("Compare an offer", { exact: true }).waitFor();
  if (check) {
    await page.getByText("Test only · simulated screen share").waitFor();
    await page.getByLabel("Scan offer", { exact: true }).tap();
    await page.getByLabel("Confirm and compare", { exact: true }).tap();
    await page.getByText("₹40", { exact: true }).first().waitFor();
    console.log(
      "Phone lab passed with simulated sharing, real OCR and ₹40 before fees.",
    );
  } else {
    console.log(
      lab
        ? "Synthetic test only. Tap Scan offer to read the test menu."
        : "Choose one desktop tab or window in the browser picker.",
    );
    console.log("Close the phone tab to finish.");
    await page.waitForEvent("close", { timeout: 0 });
  }
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
