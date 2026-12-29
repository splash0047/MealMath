import { explore, headline } from "../src/providers/evidence.ts";
import { randomId, RateLimited, Reconnect } from "./swiggy.mjs";

const array = (x) => (Array.isArray(x) ? x : []);
const data = (x) => x?.data ?? x;
const id = (x) =>
  typeof x === "string" && x.trim() && x.length <= 128 ? x : null;
const text = (x) => (typeof x === "string" ? x.trim().slice(0, 120) : "");
function money(n, unit) {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  const v = n * (unit === "INR" ? 100 : unit === "PAISE" ? 1 : NaN);
  return Math.abs(v - Math.round(v)) < 1e-6 && v <= 100000000
    ? Math.round(v)
    : null;
}
export async function addresses(read) {
  const list = new Map();
  for (let page = 1; page <= 5; page++) {
    const reply = data(await read("get_addresses", { page, pageSize: 10 }));
    if (!Array.isArray(reply.addresses)) throw Error("No address response");
    for (const a of reply.addresses) {
      if (!id(a.id)) continue;
      const tag = [a.addressCategory, a.addressTag].find((t) =>
        /^(home|work|office|other)$/i.test(t),
      );
      list.set(randomId(), {
        addressId: a.id,
        label: (tag ?? "Address") + " · " + (list.size + 1),
      });
    }
    if (!reply.pagination?.hasMore) break;
  }
  return list;
}

function item(x, unit, main) {
  const sku = id(x.menu_item_id ?? x.id),
    name = text(x.name);
  const unitPaise = money(x.price, unit);
  if (!sku || !name || !unitPaise || !(x.inStock === 1 || x.inStock === true))
    return null;
  // Optional customization flags may be absent. Require explicit evidence for combinations.
  return {
    sku,
    name,
    unitPaise,
    main,
    available: true,
    veg: x.isVeg ?? null,
    max: 1,
    resolved: x.hasVariants === false && x.hasAddons === false && !x.priceModel,
    offerEligible: null,
  };
}
function menuRows(menu) {
  return array(menu.categories)
    .flatMap((c) => c.subcategories ?? [c])
    .flatMap((c) => array(c.items));
}
// Optional provider-issued URL only. Never generate an outlet slug or a cart link.
export function outletURL(raw, outletId) {
  if (typeof raw !== "string" || !/^\d+$/.test(outletId)) return null;
  const match =
    /^https:\/\/www\.swiggy\.com\/city\/[a-z0-9-]+\/[a-z0-9-]+-rest(\d+)\/?$/.exec(
      raw,
    );
  return match && match[1] === outletId && match[0] === raw ? raw : null;
}
function toCard(entry, unit, foodLimit) {
  const { dish, menu } = entry;
  const main = item(dish, unit, true);
  const all = new Map([[main.sku, main]]);
  let inconsistent = false;
  for (const row of menuRows(menu)) {
    if (row.id === main.sku && !(row.inStock === 1 || row.inStock === true))
      inconsistent = true;
    const x = item(row, unit, row.id === main.sku);
    if (!x) continue;
    if (all.has(x.sku) && all.get(x.sku).unitPaise !== x.unitPaise)
      inconsistent = true;
    if (x.sku === main.sku) {
      if (!dish.hasVariants && !dish.hasAddons && !dish.priceModel)
        all.set(x.sku, x);
    } else all.set(x.sku, x);
  }
  const products = [...all.values()];
  const anchor = all.get(main.sku);
  const terms = entry.terms;
  const proposal =
    terms && !inconsistent && menu.restaurant?.id === dish.restaurant_id
      ? explore(products, main.sku, terms, foodLimit)
      : null;
  const scenarios = array(proposal?.scenarios).slice(0, 3);
  const card = {
    handle: randomId(),
    destination: outletURL(menu.restaurant?.url, dish.restaurant_id),
    outlet: text(dish.restaurant_name),
    dish: anchor.name,
    unitPaise: anchor.unitPaise,
    terms: inconsistent ? null : terms,
    partial: !!menu.hasMore || !!proposal?.partial || entry.partial,
    note: inconsistent
      ? "Menu prices changed. Search again."
      : !anchor.resolved
        ? "Check customizations in Swiggy."
        : entry.duplicate
          ? "Repeated coupon across outlets. Savings withheld."
          : !terms
            ? "No reliable offer terms for this outlet."
            : "Eligibility and charges need confirmation.",
    options: scenarios.map((x) => ({
      name: x.items.map((k) => all.get(k).name).join(" + "),
      food: x.foodPaise,
      conditional: x.ifEligibleBeforeFeesPaise,
      discount: x.hypotheticalDiscountPaise,
    })),
  };
  // Keep the exact allowed combinations on the server, including a no-coupon baseline.
  const candidates =
    anchor.resolved &&
    !inconsistent &&
    menu.restaurant?.id === dish.restaurant_id
      ? [[anchor.sku], ...scenarios.map((x) => x.items)]
      : [];
  return {
    card,
    selection: { restaurantId: dish.restaurant_id, all, candidates },
  };
}

export async function search(read, { addressId, query, unit, foodLimit, veg }) {
  // The user can browse without a dish. The upstream search still needs a query.
  const nearby = !query;
  const found = nearby
    ? data(
        await read("search_restaurants", {
          addressId,
          query: "popular food near me",
        }),
      )
    : null;
  if (nearby && !Array.isArray(found?.restaurants))
    throw Error("No restaurant data");
  const results = nearby
    ? {
        hasMore: true,
        items: found.restaurants
          .filter((r) => r.availabilityStatus === "OPEN")
          .map((r) => ({
            restaurant_id: r.id,
            restaurant_name: r.name,
            offer: r.offer,
          })),
      }
    : data(await read("search_menu", { addressId, query }));
  if (!Array.isArray(results.items) || results.items.length > 1000)
    throw Error("No menu data");
  const seen = new Set(),
    entries = [];
  let partial = !!results.hasMore;
  for (const dish of results.items) {
    if (
      !id(dish.restaurant_id) ||
      !text(dish.restaurant_name) ||
      (!nearby &&
        (!item(dish, unit, true) ||
          money(dish.price, unit) > foodLimit ||
          (veg && dish.isVeg !== true)))
    )
      continue;
    if (seen.has(dish.restaurant_id) || seen.size === 3) {
      partial = true;
      continue;
    }
    seen.add(dish.restaurant_id);
    const args = { addressId, restaurantId: dish.restaurant_id };
    const entry = {
      dish,
      menu: {},
      terms: null,
      partial: false,
      signatures: [],
    };
    try {
      const menu = data(
        await read("get_restaurant_menu", { ...args, page: 1, pageSize: 5 }),
      );
      if (
        menu.restaurant?.id !== args.restaurantId ||
        menu.restaurant?.isOpen !== true
      ) {
        partial = true;
        continue;
      }
      entry.menu = menu;
      if (veg)
        entry.menu = {
          ...menu,
          categories: [
            { items: menuRows(menu).filter((x) => x.isVeg === true) },
          ],
        };
      if (nearby) {
        // Conservative, bounded starter set. Do not label drinks or unknown categories as mains.
        entry.mains = menuRows(entry.menu)
          .filter((x) =>
            /\b(poha|pohe|upma|idli|dosa|paratha|thali|biryani|pulao|meal|sandwich|burger|khichdi|wrap|roll|pav bhaji|vada pav|noodles|rice bowl|uttapam)\b/i.test(
              text(x.name),
            ),
          )
          .map((x) => ({
            ...x,
            restaurant_name: dish.restaurant_name,
            restaurant_id: dish.restaurant_id,
            menu_item_id: x.id,
          }))
          .filter(
            (x) =>
              item(x, unit, true)?.resolved &&
              money(x.price, unit) <= foodLimit,
          )
          .sort((a, b) => a.price - b.price)
          .slice(0, 6);
        if (!entry.mains.length) continue;
      }
      const offers = data(await read("fetch_food_coupons", args));
      // Cart-sensitive messages are never absolute terms. An explicit outlet mismatch invalidates the feed.
      if (
        offers.summary?.filter_applied !== "COD only" ||
        [offers.restaurantId, offers.restaurant_id].some(
          (v) => v != null && v !== args.restaurantId,
        )
      )
        throw Error("Scope");
      for (const coupon of array(offers.coupon_sections).flatMap((s) =>
        array(s.coupons),
      )) {
        const fields = [coupon.title, coupon.subtitle, coupon.description]
          .map(text)
          .filter(Boolean);
        if (fields.length) entry.signatures.push(JSON.stringify(fields));
        // Unbound cart coupons cannot be attributed to this outlet.
        const owner =
          coupon.restaurantId ??
          coupon.restaurant_id ??
          offers.restaurantId ??
          offers.restaurant_id;
        if (
          [coupon.restaurantId, coupon.restaurant_id].some(
            (v) => v != null && v !== args.restaurantId,
          )
        )
          continue;
        if (owner === args.restaurantId && !entry.terms)
          entry.terms = fields.find((x) => headline(x)) ?? null;
      }
    } catch (e) {
      if (
        e instanceof Reconnect ||
        e instanceof RateLimited ||
        e?.name === "AbortError"
      )
        throw e;
      entry.partial = true;
      entry.terms = null;
    }
    if (!nearby || entry.mains?.length) entries.push(entry);
  }
  for (const entry of entries) {
    entry.duplicate = entries.some(
      (o) =>
        o !== entry && entry.signatures.some((s) => o.signatures.includes(s)),
    );
    if (entry.duplicate) entry.terms = null;
    // A headline on an outlet's own search/menu record is independent of the cart.
    const direct = [entry.dish.offer, entry.menu.restaurant?.offer]
      .map(text)
      .find((x) => headline(x));
    if (direct) {
      entry.terms = direct;
      entry.duplicate = false;
    }
  }
  const rows = entries.map((e) => {
    if (!nearby) return toCard(e, unit, foodLimit);
    // Compare simple mains and the listed price of each main on its own.
    // Missing charges keep all of these outside delivered-price rankings.
    const score = ({ card }) =>
      Math.min(card.unitPaise, card.options[0]?.conditional ?? Infinity);
    return e.mains
      .map((dish) => toCard({ ...e, dish }, unit, foodLimit))
      .sort((a, b) => score(a) - score(b))[0];
  });
  rows.sort(
    (a, b) =>
      Number(!!b.card.options.length) - Number(!!a.card.options.length) ||
      (a.card.options[0]?.conditional ?? a.card.unitPaise) -
        (b.card.options[0]?.conditional ?? b.card.unitPaise),
  );
  return { rows, partial: partial || rows.some((x) => x.card.partial) };
}

// A matched existing bill is informational. It never verifies a hypothetical basket.
export function currentBill(raw, selection, addressId, unit) {
  const no = { matched: false };
  const c = raw?.data,
    p = c?.pricing,
    lines = array(c?.items);
  if (
    !selection ||
    raw?.addressId !== addressId ||
    raw.statusCode !== 0 ||
    !c?.cart_id ||
    c.delivery_issue ||
    c?.restaurant?.id !== selection.restaurantId ||
    !lines.length ||
    lines.length > 3 ||
    !p ||
    p.item_total_strike_off !== false
  )
    return no;
  const units = [];
  let subtotal = 0;
  for (const line of lines) {
    const product = selection.all.get(line.menu_item_id);
    if (
      !product?.resolved ||
      !(line.in_stock === true || line.in_stock === 1) ||
      line.quantity !== 1 ||
      (line.variants != null &&
        (!Array.isArray(line.variants) || line.variants.length)) ||
      (line.addons != null &&
        (!Array.isArray(line.addons) || line.addons.length)) ||
      money(line.subtotal, unit) !== product.unitPaise
    )
      return no;
    units.push(product.sku);
    subtotal += product.unitPaise;
  }
  const canonical = (items) => JSON.stringify([...items].sort());
  if (
    !selection.candidates.some((combo) => canonical(units) === canonical(combo))
  )
    return no;
  const discount = money(c.offers?.coupon_discount, unit),
    delivery = money(p.delivery_charge, unit),
    fees = money(p.taxes_and_charges, unit),
    total = money(p.to_pay, unit);
  if (
    money(p.item_total, unit) !== subtotal ||
    [discount, delivery, fees, total].includes(null) ||
    discount > subtotal ||
    !discount ||
    !text(c.offers?.coupon_applied) ||
    subtotal - discount + delivery + fees !== total
  )
    return no;
  return {
    matched: true,
    items: units.map((k) => selection.all.get(k).name),
    subtotal,
    discount,
    delivery,
    fees,
    total,
  };
}
