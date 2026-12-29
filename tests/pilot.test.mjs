import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import {
  login,
  registerClient,
  reader,
  withReader,
  RateLimited,
  Reconnect,
} from "../server/swiggy.mjs";
import { search, currentBill } from "../server/discovery.mjs";
import { configuration } from "../server/index.mjs";
import { pilot, fixture, poha } from "./pilot-fixture.mjs";
import { defaults, discover } from "../src/pricing/menu.ts";

const input = {
  addressId: "private-address",
  unit: "INR",
  foodLimit: 21000,
  query: "Poha",
  veg: true,
};
test("sample poha stays outside the budget, including after account and provider switches", () => {
  for (const source of ["Swiggy", "Zomato"])
    for (const account of ["A", "B"]) {
      const ctx = { source, account, area: "Baner" };
      const result = discover(ctx, 8000, defaults, "poha")[0];
      assert.equal(result.best.totalPaise, null);
      assert.equal(
        result.best.food - result.best.discountPaise,
        account === "A" ? 3600 : 6000,
      );
      assert.equal(
        discover(ctx, 8000, { ...defaults, within: true }, "poha").length,
        0,
      );
    }
});
test("opt-in and confirmed units required", () => {
  assert.equal(configuration({}).enabled, false);
  assert.throws(() =>
    configuration({ SWIGGY_ENABLED: "true", SWIGGY_CLIENT_ID: "demo" }),
  );
});
test("authorization rejects wrong state, expired state, duplicate codes and replay", async () => {
  let time = 0,
    exchanges = 0;
  const start = () =>
    login(
      "demo",
      "http://localhost:43127/api/callback",
      () => time,
      async () => {
        exchanges++;
        return Response.json({
          token_type: "Bearer",
          access_token: "t",
          expires_in: 30,
        });
      },
    );
  const query = (p) =>
    new URLSearchParams({
      code: "x",
      state: new URL(p.url).searchParams.get("state"),
    });
  const p = start();
  await assert.rejects(p.exchange(new URLSearchParams("state=wrong&code=x")));
  await p.exchange(query(p));
  await assert.rejects(p.exchange(query(p)));
  const d = start(),
    q = query(d);
  q.append("code", "x");
  await assert.rejects(d.exchange(q));
  const late = start();
  time = 300001;
  await assert.rejects(late.exchange(query(late)));
  assert.equal(exchanges, 1);
});
test("reader rejects all writes even if advertised by the upstream server", async () => {
  const fake = { callTool: () => assert.fail("write attempted") };
  for (const op of [
    "apply_food_coupon",
    "update_food_cart",
    "place_food_order",
    "flush_food_cart",
    "delete_address",
  ]) {
    await assert.rejects(
      reader(fake, new Set([op]), new AbortController().signal)(op, {}),
      /Unavailable read/,
    );
  }
});
test("MCP errors and malformed envelopes do not become offers", async () => {
  for (const reply of [
    { isError: true },
    { content: [{ type: "text", text: "unknown" }] },
    { structuredContent: { success: false } },
  ]) {
    const read = reader(
      { callTool: async () => reply },
      new Set(["search_menu"]),
      new AbortController().signal,
    );
    await assert.rejects(read("search_menu", {}));
  }
});
test("SDK fails closed for rejected authorization or throttling", async () => {
  for (const [status, kind] of [
    [401, Reconnect],
    [419, Reconnect],
    [429, RateLimited],
  ]) {
    await assert.rejects(
      withReader(
        "test",
        new AbortController().signal,
        () => {},
        async () => new Response(null, { status }),
      ),
      kind,
    );
  }
});
test("offer search suppresses identical coupon feeds, including a repeated full rule", async () => {
  const found = await search(
    (op, args) =>
      op === "search_menu"
        ? { items: [poha, { ...poha, restaurant_id: "r2" }] }
        : fixture(op, args),
    input,
  );
  assert.equal(found.rows.length, 2);
  for (const { card } of found.rows) {
    assert.match(card.note, /Repeated/);
    assert.deepEqual(card.options, []);
  }
});
test("unbound cart messages, discounts for other outlets and uncertain variants stay unpriced", async () => {
  for (const kind of [
    "progress",
    "wrong outlet",
    "unbound",
    "modifier",
    "unavailable",
  ]) {
    const found = await search((op, args) => {
      const reply = fixture(op, args);
      if (op === "fetch_food_coupons") {
        if (kind === "progress")
          reply.coupon_sections[0].coupons[0].title =
            "Save ₹110 on this order!";
        if (kind === "wrong outlet") reply.restaurantId = "r2";
        if (kind === "unbound") delete reply.restaurantId;
        if (kind === "unavailable") throw Error("unavailable");
      }
      if (kind === "modifier" && op === "get_restaurant_menu")
        reply.categories[0].items[0].hasAddons = true;
      return reply;
    }, input);
    assert.deepEqual(found.rows[0].card.options, []);
  }
});
test("exact existing bill needs matching address, outlet, items, positive discount and complete charges", async () => {
  const chosen = (await search(fixture, input)).rows[0].selection;
  const verify = (cart) =>
    currentBill(cart, chosen, input.addressId, input.unit);
  assert.equal(verify(fixture("get_food_cart")).total, 6000);
  for (const change of [
    (c) => (c.data.restaurant.id = "r2"),
    (c) => (c.addressId = "other"),
    (c) => (c.statusCode = 6),
    (c) => (c.data.items[0].quantity = 2),
    (c) => (c.data.items[0].addons = [{}]),
    (c) => (c.data.items[0].in_stock = 0),
    (c) => (c.data.pricing.to_pay = 61),
    (c) => (c.data.pricing.item_total_strike_off = true),
    (c) => delete c.data.pricing.delivery_charge,
    (c) => (c.data.offers.coupon_discount = 0),
  ]) {
    const c = fixture("get_food_cart");
    change(c);
    assert.deepEqual(verify(c), { matched: false });
  }
});
async function harness(t, on = true) {
  const fixture = pilot(on),
    { server } = fixture;
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const origin = "http://localhost:" + server.address().port;
  function browser() {
    let cookie = "";
    async function call(path, body, overrides = {}) {
      const r = await fetch(origin + path, {
        redirect: "manual",
        method: body ? "POST" : "GET",
        headers: {
          cookie,
          origin,
          "Content-Type": "application/json",
          ...overrides,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const header = r.headers.get("set-cookie");
      if (header) {
        assert.match(header, /HttpOnly/);
        cookie = header.split(";")[0];
      }
      const raw = await r.text();
      assert.doesNotMatch(
        raw,
        /private-|hidden-phone|hidden-address|cart_id|access_token|code_verifier/,
      );
      return {
        status: r.status,
        data: raw ? JSON.parse(raw) : null,
        location: r.headers.get("location"),
      };
    }
    async function auth(code) {
      const start = await call("/api/connect", {});
      const url = fixture.authorize(start.data.url, code);
      const callback = url.slice(origin.length);
      assert.equal((await call(callback)).location, "/?pilot=connected");
      assert.equal((await call(callback)).location, "/?pilot=failed");
      const list = await call("/api/addresses", {});
      assert.equal(list.status, 200);
      return list.data.places[0].key;
    }
    return { auth, call };
  }
  return { ...fixture, browser };
}
test("disabled pilot and cross-origin calls cannot start a session", async (t) => {
  const h = await harness(t, false),
    b = h.browser();
  assert.equal((await b.call("/api/connect", {})).status, 403);
  assert.equal((await b.call("/api/session")).data.enabled, false);
  assert.equal(
    (await b.call("/api/connect", {}, { origin: "https://example.org" })).data
      .error,
    "origin",
  );
});
test("full browser session via mocked Swiggy auth and MCP, with expiry, isolation and disconnect", async (t) => {
  const h = await harness(t),
    a = h.browser(),
    b = h.browser();
  assert.equal((await a.call("/api/addresses", {})).status, 401);
  const area = await a.auth("a"),
    other = await b.auth("b");
  assert.notEqual(area, other);
  const payload = { area, query: "poha", foodLimit: 21000, veg: true };
  assert.equal((await b.call("/api/search", payload)).status, 400);
  const found = await a.call("/api/search", payload);
  assert.equal(found.status, 200);
  assert.equal(found.data.partial, true);
  const card = found.data.rows[0];
  assert.deepEqual(
    card.options.map((x) => x.conditional),
    [3600, 6000],
  );
  assert.equal(h.calls.includes("get_food_cart"), false);
  const selection = { area, handle: card.handle };
  assert.equal(
    (await b.call("/api/cart", { ...selection, area: other })).status,
    409,
  );
  assert.equal((await a.call("/api/cart", selection)).data.total, 6000);
  assert.equal(h.tokens.at(-1), "Bearer private-a");
  h.advance(120000);
  assert.equal((await a.call("/api/cart", selection)).status, 409);
  assert.equal((await a.call("/api/disconnect", {})).data.revoked, true);
  assert.equal((await a.call("/api/addresses", {})).status, 401);
  assert.equal((await b.call("/api/session")).data.connected, true);
  h.advance(1200000);
  assert.equal((await b.call("/api/session")).data.connected, false);
});

import { outletURL } from "../server/discovery.mjs";
import { partnerScenarios } from "../server/zomato.mjs";
test("handoff only accepts a trusted URL for the exact outlet", () => {
  const valid = "https://www.swiggy.com/city/sample/test-rest123";
  assert.equal(outletURL(valid, "123"), valid);
  for (const url of [
    valid + "?x=1",
    valid + "#fragment",
    valid.replace(".com/", ".com.example.org/"),
    valid.replace("https", "http"),
    null,
  ])
    assert.equal(outletURL(url, "123"), null);
  assert.equal(outletURL(valid, "12"), null);
});
test("partner fixture joins by outlet, revision and account, never by restaurant name", () => {
  const ids = {
    connection: "b",
    area: "local",
    outlet: "1",
    revision: "test1",
    expiresAt: 2000,
  };
  const offer = {
    ...ids,
    serviceable: true,
    banner: "70% off up to ₹100 above ₹99",
  };
  const menu = {
    ...ids,
    currency: "INR",
    unit: "paise",
    items: [
      {
        sku: "test",
        name: "Poha",
        main: true,
        unitPaise: 12000,
        available: true,
        veg: true,
        max: 1,
        resolved: true,
        offerEligible: null,
      },
    ],
  };
  const trial = (p = {}, time = 1000) =>
    partnerScenarios(offer, { ...menu, ...p }, "test", 21000, time);
  assert.equal(trial().scenarios[0].ifEligibleBeforeFeesPaise, 3600);
  assert.equal(trial().scenarios[0].totalPaise, null);
  for (const p of [
    { outlet: "2" },
    { connection: "c" },
    { area: "another" },
    { revision: "v2" },
    { unit: "rupees" },
  ])
    assert.equal(trial(p), null);
  assert.equal(trial({}, 2000), null);
});

test("dish-free discovery reads only open outlets and never makes drinks into meals", async () => {
  const visited = [];
  const read = (op, args) => {
    if (op === "search_restaurants")
      return {
        restaurants: [
          { id: "unavailable", name: "Closed", availabilityStatus: "CLOSED" },
          ...Array.from({ length: 8 }, (_, i) => ({
            id: "r" + i,
            name: "Open " + i,
            availabilityStatus: "OPEN",
          })),
        ],
      };
    const r = fixture(op, args);
    if (op === "get_restaurant_menu") {
      visited.push(args.restaurantId);
      r.categories[0].items.unshift({
        id: "water",
        name: "Water",
        price: 3,
        inStock: 1,
        isVeg: true,
        hasVariants: false,
        hasAddons: false,
      });
    }
    return r;
  };
  const result = await search(read, { ...input, query: "" });
  assert.equal(result.rows.length, 3);
  assert.deepEqual(visited, ["r0", "r1", "r2"]);
  assert.ok(result.rows.every((x) => x.card.dish !== "Water"));
  assert.equal(result.partial, true);
});
test("dynamic registration is opt-in and validates the returned local callback", async () => {
  const env = { SWIGGY_ENABLED: "true", SWIGGY_PRICE_UNIT: "INR" };
  assert.throws(() => configuration(env));
  assert.equal(
    configuration({ ...env, SWIGGY_DYNAMIC_REGISTRATION: "true" }).dynamic,
    true,
  );
  const url = "http://localhost:43127/api/callback";
  const request = async (target, opts) => {
    assert.equal(target, "https://mcp.swiggy.com/auth/register");
    assert.equal(opts.redirect, "error");
    assert.deepEqual(JSON.parse(opts.body).redirect_uris, [url]);
    return Response.json({ client_id: "test-client", redirect_uris: [url] });
  };
  assert.equal(await registerClient(url, request), "test-client");
  await assert.rejects(
    registerClient("https://example.invalid/api/callback", request),
  );
  await assert.rejects(
    registerClient(url, async () =>
      Response.json({
        client_id: "test",
        redirect_uris: ["https://example.invalid"],
      }),
    ),
  );
});
