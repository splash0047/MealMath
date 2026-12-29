import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await b.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
let errors = [];
try {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 175));
  });
  page.on("requestfailed", (r) =>
    errors.push("failed " + r.url().slice(0, 85)),
  );
  page.setDefaultTimeout(3100);
  const entry =
    process.argv[2] ?? pathToFileURL("dist/MealMath-Demo.html").href;
  if (entry.startsWith("file:")) await page.context().setOffline(true);
  await page.goto(entry, { waitUntil: "networkidle" });
  const l = (s) => page.getByLabel(s, { exact: true }),
    t = (s) => page.getByText(s, { exact: true }),
    see = (s) => t(s).first().waitFor({ state: "visible" }),
    absent = async (s) => assert.equal(await t(s).count(), 0, s);
  const snap = async (name) => {
    if (!process.env.MEALMATH_SHOTS) return;
    await page.waitForTimeout(400);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: process.env.MEALMATH_SHOTS + "/" + name + ".png",
    });
  };
  const modal = async (label, str) => {
    await l(label).click();
    await t(str).last().click();
    await l("Close dialog").waitFor({ state: "hidden" });
  };
  await see("₹63.80");
  const photoCount = await page.evaluate(
    () =>
      [...document.images].filter((img) => img.complete && img.naturalWidth > 0)
        .length,
  );
  assert.ok(photoCount >= 6, "All six food photos should load");
  for (const [name, theme] of [
    ["mint2", null],
    ["chilli", "Chilli & apricot"],
    ["plum", "Plum & lilac"],
    [null, "Mint & lime"],
  ]) {
    if (theme) await modal("Change colour theme", theme);
    if (name) await snap(name);
  }
  console.log("themes passed");
  await l("Provider access").click();
  await t("Try the poha example").click();
  await see("₹36 before fees if eligible");
  await t("Kanda poha + Vada pav").click();
  await see("₹24 more before fees than Kanda poha.");
  await snap("poha-bill");
  await l("Close dialog").click();
  await l("Search meals").fill("poha");
  await see("Kanda poha");
  await absent("Within budget");
  await l("Clear search").click();
  console.log("Poha and unverified totals passed");
  await l("Save Rajma rice + Water").click();
  await l("Saved").click();
  await see("Saved meals");
  await absent("Mini veg thali");
  await modal("Account A", "Account B");
  await see("No saved matches here");
  await l("Explore").click();
  await see("₹103.70");
  await absent("₹63.80");
  await modal("Account B", "Account A");
  await see("₹63.80");
  console.log("saved, accounts passed");
  await t("Rajma rice + Water").first().click();
  await see("Basket details");
  await see("−₹159.20");
  await snap("receipt");
  await t("Rajma rice + Papad").last().click();
  await see("₹68");
  await see("−₹160");
  await l("Close dialog").click();
  await t("Zomato").click();
  await see("₹83.70");
  await t("Swiggy").click();
  await see("₹63.80");
  await modal("Delivery area Baner", "Aundh, Pune");
  await see("₹71.80");
  await modal("Delivery area Aundh", "Baner, Pune");
  console.log("receipt, alternatives, provider, area passed");
  await modal("Sort meals", "Fastest delivery");
  await see("Fastest");
  await l("Search meals").fill("Papad");
  await see("Rajma rice + Papad");
  await absent("Mini veg thali");
  await l("Clear search").click();
  await l("Change budget ₹80").click();
  await l("Budget in rupees").fill("0");
  await l("Update budget").click();
  await see("Enter a whole amount between ₹1 and ₹9,999.");
  await l("Budget in rupees").fill("64");
  await l("Update budget").click();
  await l("Change budget ₹64").waitFor();
  console.log("sort, search, budget passed");
  await l("Filters").click();
  await see("Within budget only");
  await snap("filters");
  const sw = page.getByRole("switch").first();
  await sw.click();
  await t("Apply filters").click();
  await see("₹63.80");
  await absent("Over budget");
  await absent("Check in app");
  await l("Filters").click();
  await t("₹150").last().click();
  await t("Apply filters").click();
  await see("No matching meals");
  await t("Clear search and filters").click();
  await see("₹63.80");
  console.log("filters passed");
  for (const width of [320, 360, 390, 620, 768, 900, 950, 1290]) {
    await page.setViewportSize({ width, height: 844 });
    await l("Change budget ₹64").waitFor();
    const cost = await t("₹63.80").first().boundingBox();
    assert(cost.y + cost.height < 770, width + " price off screen");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      width + " overflow",
    );
  }
  assert.deepEqual(errors, []);
  console.log("all checks passed", entry.split(":")[0]);
} catch (e) {
  console.log(errors, (await page.locator("body").innerText()).slice(-600));
  throw e;
} finally {
  await b.close();
}
