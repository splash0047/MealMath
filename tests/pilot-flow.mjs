// Local-only end-to-end test using synthetic login, menu and cart data.
import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { pilot } from "./pilot-fixture.mjs";

const mock = pilot();
mock.server.listen(0, "127.0.0.1");
await once(mock.server, "listening");
const origin = "http://localhost:" + mock.server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(20000);
await page.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (url.origin === origin) return route.continue();
  if (
    url.origin === "https://mcp.swiggy.com" &&
    url.pathname === "/auth/authorize"
  ) {
    return route.fulfill({
      status: 303,
      headers: { location: mock.authorize(url.href, "test-oauth") },
    });
  }
  errors.push("Unexpected request outside the local fixture");
  return route.abort();
});
try {
  const press = (name) => page.getByLabel(name, { exact: true }).click();
  const find = (s) => page.getByText(s, { exact: true }).first();
  await page.goto(origin);
  await press("Nearby on Swiggy");
  await press("Connect Swiggy");
  await find("Home · 1").click();
  await press("Find nearby offers");
  await find("Sample Tiffin").waitFor();
  assert.ok(mock.calls.includes("search_restaurants"));
  await page.getByLabel("Dish to check").fill("poha");
  await press("Find Swiggy offers");
  await find("Sample Tiffin").waitFor();
  await find("₹120 − ₹84 = ₹36 before fees if eligible").waitFor();
  assert.ok(!mock.calls.includes("get_food_cart"));
  await press("Check existing cart at Sample Tiffin");
  await find("Current Swiggy cart · ₹60").waitFor();
  assert.equal(mock.calls.filter((x) => x === "get_food_cart").length, 1);
  if (process.env.MEALMATH_SHOTS)
    await page.screenshot({ path: process.env.MEALMATH_SHOTS + "/pilot.png" });
  await page.getByLabel("Dish to check").fill("dosa");
  assert.equal(await find("Current Swiggy cart · ₹60").count(), 0);
  await press("Disconnect Swiggy");
  await find("Disconnected.").waitFor();
  assert.equal(mock.calls.at(-1), "logout");
  await press("Close dialog");
  await press("Nearby on Swiggy");
  await find("Connect Swiggy").waitFor();
  assert.equal(await find("Home · 1").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Mock login, address choice, discovery, price check and logout passed",
  );
} catch (e) {
  console.log(errors, (await page.locator("body").innerText()).slice(-650));
  throw e;
} finally {
  await browser.close();
  mock.server.close();
  mock.server.closeAllConnections();
}
