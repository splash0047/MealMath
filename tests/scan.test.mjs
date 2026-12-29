import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFrame, compare } from "../src/scan/parse.ts";
import { sample } from "./scan-examples.mjs";
const banner = "80% OFF up to ₹160 on orders above ₹199";
test("one percentage banner, whole-rupee cap, unknown equality", () => {
  const scan = parseFrame(banner + "\nPoha ₹120\nIdli ₹80\nDosa ₹79");
  const r = compare(scan, 0);
  assert.equal(r.target, 20000);
  assert.equal(r.scenarios[0].ifEligibleBeforeFeesPaise, 4000);
  assert.ok(
    r.scenarios.every(
      (x) =>
        x.foodPaise > 19900 && x.totalPaise === null && x.withinBudget === null,
    ),
  );
});
test("Poha alone beats reaching the discount cap", () => {
  const r = compare(parseFrame(sample.join("\n")), 0);
  assert.deepEqual(
    r.scenarios.map((x) => x.ifEligibleBeforeFeesPaise),
    [3600, 6000],
  );
  assert.equal(r.target, 14300);
});
test("flat banner with wrapped lines and inclusive minimum", () => {
  const r = compare(parseFrame("Flat Rs. 60 off\nfrom INR 99\nUpma Rs 99"), 0);
  assert.equal(r.target, 9900);
  assert.equal(r.scenarios[0].ifEligibleBeforeFeesPaise, 3900);
});
test("secondary image cannot silently replace the selected offer", () => {
  assert.equal(parseFrame(banner, true), "multiple");
  assert.equal(parseFrame("Extra Rs 40", true), "menu");
  assert.equal(parseFrame("Poha ₹120", true).items.length, 1);
  assert.equal(parseFrame("Poha ₹120"), "unclear");
  assert.equal(parseFrame(banner).items.length, 0);
});
test("reject ambiguous promotions, unsupported rates and duplicate variants", () => {
  for (const text of [
    banner + "\n" + banner,
    banner + "\nFlat ₹40 off from ₹50",
  ])
    assert.equal(parseFrame(text), "multiple");
  for (const text of [
    "120% off upto ₹50 above ₹100",
    "Add Rs 10 more",
    banner + "\nPoha ₹80\nPoha ₹200",
    "",
    "70% off up to ₹120",
  ])
    assert.equal(parseFrame(text), "unclear");
});
test("flag uncertain currency glyphs and exclude charges or struck-through price pairs", () => {
  const x = parseFrame(
    "70% OFF UP TO ¥100 ABOVE %99\nPoha ¥120\nTax ₹5\nTotal ₹130\nTea ₹10 ₹20\nAdd ₹40\nSide ₹30.50",
  );
  assert.equal(x.uncertain, true);
  assert.deepEqual(x.items, [{ name: "Poha", unitPaise: 12000 }]);
});
test("private screen hints stop the entire scan", () => {
  for (const hint of [
    "OTP",
    "123456",
    "card",
    "sign in",
    "address",
    "payment",
    "name@example.net",
    "UPI",
    "CVV",
    "phone",
    "Checkout",
  ]) {
    assert.equal(parseFrame(banner + "\n" + hint), "private");
  }
});
test("only items from this frame and a maximum of three distinct dishes", () => {
  const scan = parseFrame(
    "Flat ₹20 off from ₹50\nPoha ₹50\nIdli ₹40\nRice ₹50\nTea ₹20",
  );
  const r = compare(scan, 1);
  assert.equal(r.scenarios.length, 6);
  assert.ok(
    r.scenarios.every(
      (x) =>
        x.items.includes("1") &&
        x.items.length <= 3 &&
        new Set(x.items).size === x.items.length,
    ),
  );
});

test("matches adjacent standalone prices and excludes section labels and fees", () => {
  const scan = parseFrame(
    banner +
      "\nRecommended\n₹100\nUpma\nRs 70\nDelivery fee\n₹20\nKanda Poha\n₹120",
  );
  assert.deepEqual(scan.items, [
    { name: "Upma", unitPaise: 7000 },
    { name: "Kanda Poha", unitPaise: 12000 },
  ]);
});
