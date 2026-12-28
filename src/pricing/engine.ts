// One provider, outlet and offer per evaluation. All currency values are integer paise.
export type Rule = {
  minimumPaise: number;
  comparator: "gte" | "gt" | "unknown";
  minimumBasis: "eligible" | "food";
  rateBps: number | null;
  capPaise: number | null;
  flatPaise: number | null;
};
export type Line = {
  sku: string;
  unitPaise: number;
  quantity: number;
  eligible: boolean;
};
export type Bill = {
  state: "INELIGIBLE" | "LEAD" | "ESTIMATE";
  discountPaise: number | null;
  totalPaise: number | null;
  withinBudget: boolean | null;
};
export type Product = Omit<Line, "quantity"> & {
  name: string;
  main: boolean;
  veg: boolean | null;
  available: boolean;
  max: number;
  pack: number | null;
};
export type Fees = {
  platform: number;
  tax: number;
  delivery: number;
  other: number;
};
export type Candidate = Bill & {
  products: Product[];
  key: string;
  food: number;
  base: number;
  packing: number | null;
};

const money = (x: unknown): x is number =>
  typeof x === "number" &&
  Number.isSafeInteger(x) &&
  x >= 0 &&
  x <= 100_000_000;
const missing: Bill = {
  state: "LEAD",
  discountPaise: null,
  totalPaise: null,
  withinBudget: null,
};
const excluded: Bill = { ...missing, state: "INELIGIBLE", discountPaise: 0 };
const sum = (items: Line[]) =>
  items.reduce((s, i) => s + i.unitPaise * i.quantity, 0);

export function price({
  items,
  rule,
  feesPaise,
  budgetPaise,
}: {
  items: Line[];
  rule: Rule | null;
  feesPaise: number | null;
  budgetPaise: number;
}): Bill {
  if (
    !rule ||
    !money(budgetPaise) ||
    !money(rule.minimumPaise) ||
    !["eligible", "food"].includes(rule.minimumBasis) ||
    !["gte", "gt", "unknown"].includes(rule.comparator) ||
    !items.length ||
    items.some(
      (i) =>
        !money(i.unitPaise) ||
        !Number.isSafeInteger(i.quantity) ||
        i.quantity < 1 ||
        typeof i.eligible !== "boolean",
    )
  )
    return missing;
  const food = sum(items);
  const eligible = sum(items.filter((i) => i.eligible));
  if (!money(food) || !money(eligible)) return missing;
  const basis = rule.minimumBasis === "food" ? food : eligible;
  if (
    !eligible ||
    basis < rule.minimumPaise ||
    (basis === rule.minimumPaise && rule.comparator === "gt")
  )
    return excluded;
  if (basis === rule.minimumPaise && rule.comparator === "unknown")
    return missing;
  const { rateBps, capPaise, flatPaise } = rule;
  let discountPaise: number;
  if (money(flatPaise) && rateBps === null && capPaise === null)
    discountPaise = Math.min(eligible, flatPaise);
  else if (
    money(rateBps) &&
    rateBps <= 10000 &&
    money(capPaise) &&
    flatPaise === null
  )
    discountPaise = Math.min(
      capPaise,
      Math.floor((eligible * rateBps) / 10000),
    );
  else return missing;
  if (!discountPaise) return excluded;
  if (!money(feesPaise)) return { ...missing, discountPaise };
  const totalPaise = food - discountPaise + feesPaise;
  return {
    state: "ESTIMATE",
    discountPaise,
    totalPaise,
    withinBudget: totalPaise <= budgetPaise,
  };
}

export function baskets(
  products: Product[],
  rule: Rule | null,
  fees: Fees | null,
  budgetPaise: number,
  foodLimit: number,
  vegOnly = false,
  pinned?: string,
) {
  const valid = products.filter(
    (p) =>
      p.available === true &&
      (!vegOnly || p.veg === true) &&
      p.sku &&
      money(p.unitPaise) &&
      p.unitPaise > 0 &&
      Number.isInteger(p.max) &&
      p.max > 0,
  );
  if (new Set(valid.map((p) => p.sku)).size !== valid.length)
    throw Error("Duplicate variant key");
  const menu = valid.slice(0, 40);
  const charges = fees
    ? [fees.tax, fees.platform, fees.delivery, fees.other]
    : [];
  const knownFees =
    charges.length === 4 && charges.every(money)
      ? charges.reduce((n, v) => n + v, 0)
      : null;
  const found: Candidate[] = [];
  function visit(list: Product[], start: number, food: number) {
    if (list.some((x) => x.main && (!pinned || x.sku === pinned))) {
      const packing = list.every((p) => money(p.pack))
        ? list.reduce((n, p) => n + p.pack!, 0)
        : null;
      const items = list.map((p) => ({ ...p, quantity: 1 }));
      const bill = price({
        items,
        rule,
        feesPaise:
          knownFees === null || packing === null ? null : knownFees + packing,
        budgetPaise,
      });
      if (bill.state !== "INELIGIBLE")
        found.push({
          ...bill,
          products: list,
          food,
          packing,
          key: JSON.stringify(list.map((x) => x.sku).sort()),
          base: sum(items.filter((p) => p.eligible)),
        });
    }
    if (list.length === 3) return;
    for (let i = start; i < menu.length; i++) {
      const x = menu[i];
      if (
        food + x.unitPaise > foodLimit ||
        list.filter((p) => p.sku === x.sku).length >= x.max
      )
        continue;
      visit([...list, x], i, food + x.unitPaise);
    }
  }
  visit([], 0, 0);
  found.sort(
    (a, b) =>
      (a.totalPaise ?? Infinity) - (b.totalPaise ?? Infinity) ||
      a.products.length - b.products.length ||
      a.food - b.food ||
      a.key.localeCompare(b.key),
  );
  return { choices: found, truncated: valid.length > 40 };
}
