import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createFeed,
  explore,
  headline,
  verify,
} from "../src/providers/evidence.ts";

// Synthetic records only. These are not provider responses or an approved API schema.
const A = {
  provider: "Swiggy",
  connection: "linked-A",
  area: "demo-area",
  membership: "plus",
  payment: "COD",
  channel: "test",
  cartRevision: "empty-1",
};
const B = { ...A, connection: "linked-B" };
const stamp = { observedAt: 1000, expiresAt: 301000 };
const page = (scope, partial = false) => ({
  ...stamp,
  scope,
  partial,
  rows: [scope.connection],
});
const selected = {
  scope: A,
  ...stamp,
  outlet: "test-1",
  offer: "DEMO",
  menuRevision: "menu-1",
  units: ["poha", "tea"],
  foodPaise: 19900,
};
const bill = {
  ...selected,
  source: "provider_bill",
  applied: true,
  serviceable: true,
  allChargesKnown: true,
  discountPaise: 15920,
  fees: { packaging: 0, platform: 1500, tax: 900, delivery: 0, other: 0 },
  roundingPaise: 0,
  payablePaise: 6380,
};
const check = (patch = {}, now = 1250) =>
  verify(selected, { ...bill, ...patch }, now, 8000);
const food = (sku, rs, main = false) => ({
  sku,
  name: sku,
  unitPaise: Math.round(rs * 100),
  main,
  available: true,
  resolved: true,
  veg: true,
  max: 1,
  offerEligible: null,
});
test("late reply for A cannot replace B even if transport ignores cancellation", async () => {
  const feed = createFeed(() => 1100);
  let finish;
  const pending = feed.refresh(
    A,
    () =>
      new Promise((r) => {
        finish = r;
      }),
  );
  assert.equal(await feed.refresh(B, async () => page(B, true)), "partial");
  finish(page(A));
  assert.equal(await pending, "superseded");
  assert.equal(feed.get(A), null);
  assert.deepEqual(feed.get(B).rows, ["linked-B"]);
  assert.equal(feed.get(B).partial, true);
});
test("disconnect discards an in-flight response", async () => {
  const feed = createFeed(() => 1200);
  const pending = feed.refresh(A, async () => page(A));
  feed.clear();
  assert.equal(await pending, "superseded");
  assert.equal(feed.get(A), null);
});
test("wrong account, provider failure and old results never fall back to demo rows", async () => {
  const feed = createFeed(() => 1200);
  await feed.refresh(A, async () => page(A));
  assert.equal(await feed.refresh(B, async () => page(A)), "invalid");
  assert.equal(feed.get(A), null);
  assert.equal(
    await feed.refresh(B, async () => {
      throw Error("offline");
    }),
    "unavailable",
  );
  assert.equal(feed.get(B), null);
});
test("earlier of upstream expiry and local two-minute limit wins", async () => {
  let now = 1050;
  const feed = createFeed(() => now);
  await feed.refresh(A, async () => ({ ...page(A), expiresAt: 1060 }));
  now = 1060;
  assert.equal(feed.get(A), null);
  await feed.refresh(A, async () => page(A));
  now = 121000;
  assert.equal(feed.get(A), null);
});
test("unbound coupon suggestions and payment conditions produce no rule", () => {
  for (const text of [
    "Save ₹110 on this order!",
    "Add ₹121 more",
    "80% off up to ₹160 above ₹199 on card",
    "FLAT100",
    "150% off up to ₹100 above ₹99",
  ])
    assert.equal(headline(text), null);
});
test("poha alone can beat a basket that reaches the cap", () => {
  const e = explore(
    [food("poha", 120, true), food("side", 40)],
    "poha",
    "70% OFF up to ₹100 above ₹99",
    21000,
  );
  assert.deepEqual(
    e.scenarios.map((x) => x.ifEligibleBeforeFeesPaise),
    [3600, 6000],
  );
  assert.ok(
    e.scenarios.every((x) => x.totalPaise === null && x.withinBudget === null),
  );
  assert.equal(e.status, "CHECK_IN_APP");
});
test("uncertain boundary, excluded side and unresolved variants", () => {
  const poha = food("poha", 89, true),
    side = food("side", 10);
  const get = (extra, word = "above") =>
    explore([poha, extra], "poha", "Flat ₹60 off " + word + " ₹99", 21000)
      .scenarios;
  assert.equal(get(side).length, 0);
  assert.equal(get(side, "from")[0].ifEligibleBeforeFeesPaise, 3900);
  assert.equal(get({ ...side, offerEligible: false }, "from").length, 0);
  assert.equal(get({ ...side, resolved: false }, "from").length, 0);
});
test("exact bill can be verified independent of item order", () => {
  assert.deepEqual(check({ units: ["tea", "poha"] }), {
    status: "VERIFIED",
    totalPaise: 6380,
    withinBudget: true,
  });
  assert.equal(
    check({ fees: { ...bill.fees, delivery: 1621 }, payablePaise: 8001 })
      .withinBudget,
    false,
  );
});
test("reject identical discounts attached to a different cart or outlet", () => {
  for (const patch of [
    { outlet: "test-2" },
    { units: ["poha", "poha"] },
    { offer: "X" },
    { menuRevision: "2" },
    { source: "coupon_hint" },
    { source: "banner" },
    { scope: B },
  ])
    assert.equal(check(patch).totalPaise, null);
});
test("area, membership, channel, provider, payment and revision cannot be exchanged", () => {
  for (const k of [
    "area",
    "payment",
    "channel",
    "membership",
    "cartRevision",
    "provider",
  ]) {
    const scope = { ...A, [k]: k === "provider" ? "Zomato" : "changed" };
    assert.equal(check({ scope }).totalPaise, null);
  }
});
test("incomplete fees, unapplied codes, order rejection and inconsistent prices are hidden", () => {
  for (const patch of [
    { allChargesKnown: false },
    { fees: { ...bill.fees, other: null } },
    { serviceable: false },
    { payablePaise: 6381 },
    { applied: false },
    { discountPaise: 0, payablePaise: 22300 },
    { roundingPaise: 100, payablePaise: 6480 },
  ])
    assert.equal(check(patch).totalPaise, null);
});
test("older than selection, expired or future quote cannot pass", () => {
  for (const patch of [
    { observedAt: 999 },
    { expiresAt: 1249 },
    { observedAt: 1300 },
  ])
    assert.equal(check(patch).totalPaise, null);
  assert.equal(check({}, 121000).totalPaise, null);
});

test("matching placeholders cannot prove account membership", () => {
  const scope = { ...A, membership: "unknown" };
  assert.equal(
    verify({ ...selected, scope }, { ...bill, scope }, 1250, 8000).totalPaise,
    null,
  );
});
