import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { once } from "node:events";
import { buildServer } from "../server/index.mjs";
import { installTab } from "./share-fixture.mjs";
import { pohaPair } from "./scan-examples.mjs";
const app = buildServer({ enabled: false });
app.listen(0, "127.0.0.1");
await once(app, "listening");
const origin = "http://localhost:" + app.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(installTab, pohaPair);
  await page.goto(origin);
  const press = (label) => page.getByLabel(label, { exact: true }).click();
  const see = (label) =>
    page.getByText(label, { exact: true }).first().waitFor();
  await see("Compare an offer");
  const body = () => page.locator("body").innerText();
  assert.doesNotMatch(
    await body(),
    /₹80|Rajma rice|demo|poha|provider access|screenshot|sample|Baner|Account A|pil[o]t|Local AI/i,
  );
  for (const width of [320, 360, 390, 412, 430, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(160);
    const box = await page
      .getByLabel("Scan offer", { exact: true })
      .boundingBox();
    assert.ok(
      box &&
        box.x >= 0 &&
        box.x + box.width <= width + 1 &&
        box.y + box.height < 820,
      "CTA " + width,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.MEALMATH_SHOTS && width === 390)
      await page.screenshot({ path: process.env.MEALMATH_SHOTS + "/home.png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await press("Scan offer");
  await press("Confirm and compare");
  await see("₹40");
  await see("₹59.70");
  assert.doesNotMatch(
    await body(),
    /Swiggy home|Zomato home|Open shared restaurant/,
  );
  await press("Save combination 1");
  await see("Saved on this device");
  await page.reload();
  await press("Saved");
  await see("Poha + Idli");
  await see("₹40 before fees");
  await page.getByText("Remove", { exact: true }).click();
  await page.reload();
  await press("Saved");
  assert.doesNotMatch(await body(), /Poha/);
  assert.deepEqual(errors, []);
  console.log(
    "Phone home, 7 widths, scan, ranking, persistent save and deletion passed.",
  );
} finally {
  await browser.close();
  app.closeAllConnections();
  app.close();
}
