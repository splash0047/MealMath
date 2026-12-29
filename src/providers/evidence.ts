// Shared rules for feed freshness, conditional baskets and exact bill checks.
import { baskets, type Product, type Rule } from "../pricing/engine.ts";

export type Scope = Readonly<{
  provider: "Swiggy" | "Zomato";
  connection: string; // Server-derived, unique per user and linked provider account
  area: string;
  membership: string;
  payment: string;
  channel: string;
  cartRevision: string;
}>;

function key(s: Scope) {
  const fields = [
    s.provider,
    s.connection,
    s.area,
    s.membership,
    s.payment,
    s.channel,
    s.cartRevision,
  ];
  return fields.every((x) => typeof x === "string" && x.trim().length > 0) &&
    ["Swiggy", "Zomato"].includes(s.provider)
    ? JSON.stringify(fields)
    : null;
}
type Stamp = { observedAt: number; expiresAt: number };
function fresh(s: Stamp, now: number) {
  return (
    [s.observedAt, s.expiresAt, now].every(Number.isSafeInteger) &&
    s.observedAt >= 0 &&
    s.observedAt <= now &&
    now < Math.min(s.expiresAt, s.observedAt + 120_000)
  );
}

export type Page<T> = Stamp & {
  scope: Scope;
  partial: boolean;
  rows: readonly T[];
};
export function createFeed<T>(clock = Date.now) {
  let generation = 0,
    active: AbortController | undefined,
    page: Page<T> | undefined;
  function clear() {
    generation++;
    page = undefined;
    active?.abort();
    active = undefined;
  }
  return {
    clear,
    async refresh(
      scope: Scope,
      read: (s: Scope, signal: AbortSignal) => Promise<Page<T>>,
    ) {
      clear();
      const expected = key(scope);
      if (!expected) return "invalid";
      const mine = generation;
      const controller = new AbortController();
      active = controller;
      try {
        const next = await read(Object.freeze({ ...scope }), controller.signal);
        if (generation !== mine) return "superseded";
        if (
          key(next.scope) !== expected ||
          !fresh(next, clock()) ||
          typeof next.partial !== "boolean" ||
          !Array.isArray(next.rows)
        )
          return "invalid";
        page = structuredClone(next);
        return next.partial ? "partial" : "ready";
      } catch {
        return mine === generation ? "unavailable" : "superseded";
      }
    },
    get(scope: Scope) {
      const expected = key(scope);
      if (
        !page ||
        !expected ||
        key(page.scope) !== expected ||
        !fresh(page, clock())
      )
        return null;
      return structuredClone(page);
    },
  };
}

// Parse only recognized headline formats. Progress messages and coupon names
// contain insufficient evidence. "Above" never qualifies an equal subtotal here.
export function headline(text: string): Rule | null {
  const offer = text.trim().replace(/\s+/g, " ").replace(/₹ /g, "₹");
  const m = offer.match(
    /^(?:(\d{1,3})% off up to ₹(\d{1,5})|flat ₹(\d{1,5}) off) (above|from|at least) ₹(\d{1,5})$/i,
  );
  if (
    !m ||
    !(Number(m[2] ?? m[3]) > 0) ||
    (m[1] && (+m[1] > 100 || +m[1] === 0))
  )
    return null;
  return {
    minimumPaise: Number(m[5]) * 100,
    minimumBasis: "eligible",
    comparator: m[4].toLowerCase() === "above" ? "unknown" : "gte",
    rateBps: m[1] ? Number(m[1]) * 100 : null,
    capPaise: m[2] ? Number(m[2]) * 100 : null,
    flatPaise: m[3] ? Number(m[3]) * 100 : null,
  };
}

type SimpleItem = Omit<Product, "pack" | "eligible"> & {
  resolved: boolean; // Fully priced SKU, including any required modifiers
  offerEligible: boolean | null;
};
export function explore(
  items: SimpleItem[],
  pinned: string,
  banner: string,
  foodLimit: number,
) {
  // A single outlet per call. A banner supports a what-if, never a budget match.
  const rule = headline(banner);
  if (!rule || !pinned || !Number.isSafeInteger(foodLimit) || foodLimit <= 0)
    return { status: "CHECK_IN_APP", scenarios: [], partial: true } as const;
  const selectable = items.filter(
    (x) => x.resolved === true && x.available === true,
  );
  const menu = selectable.map((x) => ({
    ...x,
    eligible: x.offerEligible !== false,
    pack: null,
  }));
  const { choices, truncated } = baskets(
    menu,
    rule,
    null,
    0,
    foodLimit,
    false,
    pinned,
  );
  const scenarios = choices
    .flatMap((c) =>
      c.discountPaise === null
        ? []
        : [
            {
              items: c.products.map((p) => p.sku),
              foodPaise: c.food,
              hypotheticalDiscountPaise: c.discountPaise,
              ifEligibleBeforeFeesPaise: c.food - c.discountPaise,
              totalPaise: null,
              withinBudget: null,
            },
          ],
    )
    .sort(
      (a, b) =>
        a.ifEligibleBeforeFeesPaise - b.ifEligibleBeforeFeesPaise ||
        a.items.length - b.items.length,
    );
  return {
    status: "CHECK_IN_APP",
    scenarios,
    partial: truncated || items.length !== selectable.length,
  } as const;
}

export type Selection = Stamp & {
  scope: Scope;
  outlet: string;
  offer: string;
  menuRevision: string;
  units: readonly string[]; // One fully resolved variant key per unit
  foodPaise: number;
};
export type Quote = Selection & {
  source: "provider_bill" | "banner" | "coupon_hint";
  applied: boolean;
  serviceable: boolean;
  allChargesKnown: boolean;
  discountPaise: number;
  fees: Record<
    "packaging" | "platform" | "delivery" | "tax" | "other",
    number | null
  >;
  roundingPaise: number;
  payablePaise: number;
};
const validMoney = (n: unknown): n is number =>
  typeof n === "number" &&
  Number.isSafeInteger(n) &&
  n >= 0 &&
  n <= 100_000_000;
function binding(s: Selection) {
  const scope = key(s.scope);
  if (Object.values(s.scope).some((v) => v.trim().toLowerCase() === "unknown"))
    return null;
  const valid = [s.outlet, s.offer, s.menuRevision, ...s.units].every(
    (x) => typeof x === "string" && x.trim(),
  );
  return scope && valid && s.units.length && validMoney(s.foodPaise)
    ? JSON.stringify([
        scope,
        s.outlet,
        s.offer,
        s.menuRevision,
        [...s.units].sort(),
        s.foodPaise,
      ])
    : null;
}
export function verify(
  selected: Selection,
  q: Quote | null,
  now: number,
  budgetPaise: number,
) {
  const unknown = {
    status: "CHECK_IN_APP",
    totalPaise: null,
    withinBudget: null,
  } as const;
  const wanted = binding(selected);
  if (
    !q ||
    !wanted ||
    !validMoney(budgetPaise) ||
    binding(q) !== wanted ||
    !fresh(q, now) ||
    !fresh(selected, now) ||
    q.observedAt < selected.observedAt ||
    q.source !== "provider_bill" ||
    q.applied !== true ||
    q.serviceable !== true ||
    q.allChargesKnown !== true ||
    !validMoney(q.discountPaise) ||
    q.discountPaise === 0 ||
    q.discountPaise > q.foodPaise ||
    !validMoney(q.payablePaise) ||
    !Number.isSafeInteger(q.roundingPaise) ||
    Math.abs(q.roundingPaise) > 99 ||
    !q.fees
  )
    return unknown;
  const charges = [
    q.fees.packaging,
    q.fees.platform,
    q.fees.delivery,
    q.fees.tax,
    q.fees.other,
  ];
  if (!charges.every(validMoney)) return unknown;
  const due =
    q.foodPaise -
    q.discountPaise +
    charges.reduce((n, x) => n + x, 0) +
    q.roundingPaise;
  if (due !== q.payablePaise) return unknown;
  return {
    status: "VERIFIED",
    totalPaise: due,
    withinBudget: due <= budgetPaise,
  } as const;
}
