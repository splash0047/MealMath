// Synthetic upstream for exercising the real MCP SDK and HTTP pilot without external traffic.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { buildServer } from "../server/index.mjs";
import { readTools } from "../server/swiggy.mjs";
export const poha = {
  name: "Poha",
  price: 120,
  inStock: 1,
  isVeg: true,
  menu_item_id: "m1",
  restaurant_id: "r1",
  restaurant_name: "Sample Tiffin",
};
export function fixture(name, args) {
  switch (name) {
    case "get_addresses":
      return {
        addresses: [
          {
            id: "private-address",
            addressCategory: "Home",
            phoneNumber: "hidden-phone",
            addressLine: "hidden-address",
          },
        ],
      };
    case "search_restaurants":
      return {
        restaurants: [
          { id: "r1", name: "Sample Tiffin", availabilityStatus: "OPEN" },
        ],
      };
    case "search_menu":
      return { items: [poha], hasMore: true };
    case "get_restaurant_menu":
      return {
        restaurant: { id: args.restaurantId, isOpen: true },
        categories: [
          {
            items: [
              {
                id: "m1",
                name: "Poha",
                inStock: 1,
                price: 120,
                isVeg: true,
                hasVariants: false,
                hasAddons: false,
              },
              {
                id: "m2",
                name: "Vada pav",
                inStock: 1,
                price: 40,
                isVeg: true,
                hasVariants: false,
                hasAddons: false,
              },
            ],
          },
        ],
      };
    case "fetch_food_coupons":
      return {
        restaurantId: args.restaurantId,
        summary: { filter_applied: "COD only" },
        coupon_sections: [
          { coupons: [{ title: "70% OFF up to ₹100 above ₹99" }] },
        ],
      };
    case "get_food_cart":
      return {
        statusCode: 0,
        addressId: "private-address",
        data: {
          cart_id: "internal",
          restaurant: { id: "r1" },
          items: [
            { menu_item_id: "m1", quantity: 1, in_stock: 1, subtotal: 120 },
          ],
          offers: { coupon_discount: 84, coupon_applied: "SAMPLE" },
          pricing: {
            item_total: 120,
            item_total_strike_off: false,
            delivery_charge: 8,
            taxes_and_charges: 16,
            to_pay: 60,
          },
        },
      };
    default:
      throw Error("Unexpected tool");
  }
}
export function pilot(enabled = true) {
  let now = Date.now();
  const calls = [],
    tokens = [],
    challenges = new Map();
  const request = async (url, opts) => {
    const path = new URL(url).pathname;
    assert.equal(new URL(url).origin, "https://mcp.swiggy.com");
    if (path === "/auth/token") {
      const body = JSON.parse(opts.body);
      assert.equal(body.client_id, "sample");
      assert.equal(
        createHash("sha256").update(body.code_verifier).digest("base64url"),
        challenges.get(body.code),
      );
      challenges.delete(body.code);
      return Response.json({
        token_type: "Bearer",
        access_token: "private-" + body.code,
        expires_in: 1200,
      });
    }
    if (path === "/auth/logout") {
      calls.push("logout");
      return Response.json({});
    }
    assert.equal(path, "/food");
    const token = opts.headers.get("authorization");
    assert.ok(token?.startsWith("Bearer private-"));
    tokens.push(token);
    if (opts.method === "GET") return new Response(null, { status: 405 });
    const { id, params, method } = JSON.parse(opts.body);
    if (method === "notifications/initialized")
      return new Response(null, { status: 202 });
    let result;
    if (method === "initialize")
      result = {
        protocolVersion: params.protocolVersion,
        serverInfo: { name: "demo", version: "1" },
        capabilities: { tools: {} },
      };
    else if (method === "tools/list")
      result = {
        tools: [...readTools, "place_food_order"].map((name) => ({
          name,
          inputSchema: { type: "object" },
        })),
      };
    else {
      assert.equal(method, "tools/call");
      assert.ok(readTools.includes(params.name));
      calls.push(params.name);
      if (params.name !== "get_addresses")
        assert.equal(params.arguments.addressId, "private-address");
      result = {
        content: [],
        structuredContent: fixture(params.name, params.arguments),
      };
    }
    return Response.json({ jsonrpc: "2.0", id, result });
  };
  const server = buildServer(
    { enabled, clientId: "sample", unit: "INR" },
    { clock: () => now, request },
  );
  return {
    server,
    calls,
    tokens,
    advance: (delta) => {
      now += delta;
    },
    authorize(url, code) {
      const u = new URL(url);
      challenges.set(code, u.searchParams.get("code_challenge"));
      return (
        u.searchParams.get("redirect_uri") +
        "?code=" +
        code +
        "&state=" +
        u.searchParams.get("state")
      );
    },
  };
}
