import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { price, baskets } from "../src/pricing/engine.ts";
import { bookmarkKey, defaults, discover, menu } from "../src/pricing/menu.ts";
import { themes } from "../src/theme.ts";

const fixtures = JSON.parse(
  readFileSync(new URL("../docs/pricing-vectors.json", import.meta.url)),
);
for (const v of fixtures)
  test(v.id + " " + v.title, () => assert.deepEqual(price(v), v.expected));
const ctx = { source: "Swiggy", account: "A", area: "Baner" };
const lookup = (options = {}, filters = {}, query = "") =>
  discover({ ...ctx, ...options }, 8000, { ...defaults, ...filters }, query);

test("same food prices differ across account, provider and area", () => {
  const get = (c) => lookup(c, {}, "rajma")[0].best;
  assert.equal(get({}).totalPaise, 6380);
  assert.equal(get({ account: "B" }).totalPaise, 10370);
  assert.equal(get({ area: "Aundh" }).totalPaise, 7180);
  assert.equal(get({ source: "Zomato" }).totalPaise, 8370);
  assert.equal(get({}).totalPaise, 6380);
});
test("only known estimates within the budget enter the filtered results", () => {
  assert.deepEqual(
    lookup({}, { within: true }).map((x) => x.best.totalPaise),
    [6380, 6600, 7300, 8000],
  );
  assert.equal(lookup({}, {}, "noodles")[0].best.totalPaise, null);
  assert.equal(lookup({}, { veg: true }, "noodles").length, 0);
  assert.equal(lookup({}, { foodLimit: 19900 }, "paratha").length, 0);
  assert.equal(lookup({}, { rate: 8000 }, "biryani").length, 0);
  assert.equal(lookup({}, { cap: 14000 }, "roll").length, 1);
});
test("exclude sides alone, excluded toppings and unknown mandatory charges", () => {
  const deal = menu(ctx)[0];
  const [main, side] = deal.items;
  const evaluate = (xs, charges = deal.fees) =>
    baskets(xs, deal.rule, charges, 8000, 21000).choices;
  assert.equal(evaluate([side]).length, 0);
  assert.equal(evaluate([main, { ...side, eligible: false }]).length, 0);
  assert.equal(evaluate([main, { ...side, pack: null }])[0].totalPaise, null);
  assert.equal(
    evaluate([main, side], { ...deal.fees, delivery: null })[0].totalPaise,
    null,
  );
  assert.equal(evaluate([{ ...main, available: false }, side]).length, 0);
  assert.throws(() => evaluate([main, main]), /Duplicate/);
});
test("enumeration matches a separate brute force search with repeats and pinned mains", () => {
  const d = menu(ctx)[0];
  const products = [
    ...d.items,
    { ...d.items[0], sku: "second", unitPaise: 9900, max: 2 },
  ];
  const expected = new Set();
  for (const a of products)
    for (const b of [null, ...products])
      for (const c of [null, ...products]) {
        const list = [a, b, c].filter(Boolean);
        const total = list.reduce((n, p) => n + p.unitPaise, 0);
        if (
          total < 19900 ||
          total > 21000 ||
          !list.some((x) => x.sku === "second")
        )
          continue;
        if (
          list.some((x) => list.filter((p) => p.sku === x.sku).length > x.max)
        )
          continue;
        expected.add(JSON.stringify(list.map((x) => x.sku).sort()));
      }
  const keys = baskets(
    products,
    d.rule,
    d.fees,
    8000,
    21000,
    false,
    "second",
  ).choices.map((c) => c.key);
  assert.ok(expected.size > 0);
  assert.equal(keys.length, expected.size);
  assert.deepEqual(new Set(keys), expected);
});
function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const t of themes)
  test("text contrast for " + t.name, () => {
    for (const [a, b] of [
      [t.ink, t.bg],
      [t.muted, t.bg],
      [t.ink, "#ffffff"],
      [t.primary, t.soft],
      [t.muted, "#ffffff"],
      [t.primary, t.bg],
      [t.hero, t.bright],
      [t.hero, "#ffffff"],
      [t.muted, t.soft],
    ]) {
      const [l, h] = [luminance(a), luminance(b)].sort((x, y) => x - y);
      assert.ok((h + 0.05) / (l + 0.05) >= 4.5, a + " on " + b);
    }
  });

test("saved combinations keep their chosen side and remain scoped to the context", () => {
  const papad = lookup({}, {}, "papad")[0];
  const saved = [bookmarkKey(ctx, papad, papad.best)];
  const get = (patch) =>
    discover({ ...ctx, ...patch }, 8000, defaults, "", false, saved);
  assert.equal(get({})[0].best.totalPaise, 6800);
  for (const change of [
    { source: "Zomato" },
    { account: "B" },
    { area: "Aundh" },
  ])
    assert.deepEqual(get(change), []);
});
