import {
  baskets,
  type Rule,
  type Fees,
  type Product,
  type Candidate,
} from "./engine.ts";

export type Source = "Swiggy" | "Zomato";
export type Account = "A" | "B";
export type District = "Baner" | "Aundh";
export type FoodImage =
  | "rajma"
  | "paratha"
  | "thali"
  | "roll"
  | "biryani"
  | "poha"
  | "noodles";
export type Settings = { account: Account; source: Source; area: District };
export type Filters = {
  foodLimit: number;
  rate: number;
  cap: number;
  veg: boolean;
  within: boolean;
};
export const defaults: Filters = {
  foodLimit: 21000,
  rate: 0,
  cap: 0,
  veg: false,
  within: false,
};
export type Deal = {
  id: FoodImage;
  outlet: string;
  minutes: number;
  code: string;
  items: Product[];
  fees: Fees | null;
  rule: Rule | null;
};
export type Result = Deal & { best: Candidate; choices: Candidate[] };

export const rupees = (paise: number) =>
  "₹" + (paise / 100).toFixed(paise % 100 ? 2 : 0);
export function describe(products: Product[]) {
  const grouped = new Map<string, { name: string; n: number }>();
  for (const item of products) {
    const entry = grouped.get(item.sku) ?? { name: item.name, n: 0 };
    entry.n++;
    grouped.set(item.sku, entry);
  }
  return [...grouped.values()]
    .map(({ name, n }) => (n > 1 ? n + " × " : "") + name)
    .join(" + ");
}
function dish(
  name: string,
  rs: number,
  main = true,
  max = 1,
  eligible = true,
  veg = true,
): Product {
  return {
    sku: name,
    name,
    unitPaise: Math.round(rs * 100),
    max,
    main,
    eligible,
    veg,
    available: true,
    pack: 0,
  };
}
function pct(rate: number, cap: number, min = 199): Rule {
  return {
    minimumPaise: min * 100,
    minimumBasis: "eligible",
    comparator: "gte",
    rateBps: rate * 100,
    capPaise: cap * 100,
    flatPaise: null,
  };
}
export function offerText(rule: Rule | null) {
  if (!rule) return "Check offer details";
  return rule.flatPaise !== null
    ? "Flat " + rupees(rule.flatPaise) + " off"
    : rule.rateBps! / 100 + "% off up to " + rupees(rule.capPaise!);
}
// Explicit local fixtures. No customer history or provider credentials.
export function menu({ source, account, area }: Settings): Deal[] {
  const a = account === "A",
    s = source === "Swiggy";
  const fees = (tax: number): Fees => ({
    platform: 1500,
    tax: tax * 100,
    other: 0,
    delivery: (a ? 0 : 2000) + (area === "Baner" ? 0 : 800),
  });
  const basic = a ? pct(80, 160) : pct(70, 140);
  const extra = area === "Baner" ? 0 : 5;
  return [
    {
      id: "rajma",
      outlet: "The Rice House",
      minutes: 22 + extra,
      items: [
        dish("Rajma rice", 189),
        dish("Water", 10, false),
        dish("Papad", 15, false),
      ],
      code: s ? (a ? "MEAL80" : "MEAL70") : "BOWL70",
      fees: fees(9),
      rule: s ? basic : pct(70, 140),
    },
    {
      id: "roll",
      outlet: "Wrap Street",
      minutes: 18 + extra,
      items: [dish("Paneer tikka roll", 150), dish("Mint dip", 15, false)],
      code: s ? "ROLL80" : "ROLL75",
      fees: fees(21),
      rule: s ? pct(80, 160, 149) : pct(75, 150, 149),
    },
    {
      id: "thali",
      outlet: "Saffron Kitchen",
      minutes: 29 + extra,
      items: [dish("Mini veg thali", 200), dish("Pickle", 10, false, 1, false)],
      code: s ? (a ? "THALI80" : "THALI70") : "THALI90",
      fees: fees(18),
      rule: s ? basic : pct(90, 180),
    },
    {
      id: "paratha",
      outlet: "Tawa & Co.",
      minutes: 25 + extra,
      items: [
        dish("Aloo paratha", 100, true, 2),
        dish("Curd", 50, false, 1, false),
      ],
      code: s ? "DOUBLE70" : "DOUBLE80",
      fees: fees(5),
      rule: s ? pct(70, 140) : pct(80, 160),
    },
    {
      id: "biryani",
      outlet: "Dum Garden",
      minutes: 31 + extra,
      items: [dish("Veg dum biryani", 205)],
      code: "DUM100",
      fees: fees(8),
      rule: { ...pct(0, 0), rateBps: null, capPaise: null, flatPaise: 10000 },
    },
    {
      id: "poha",
      outlet: "Morning Spoon",
      minutes: 16 + extra,
      items: [dish("Kanda poha", 120), dish("Vada pav", 40, false)],
      code: "Sample offer",
      fees: null,
      rule: a ? pct(70, 100, 99) : pct(50, 80, 99),
    },
    {
      id: "noodles",
      outlet: "Wok District",
      minutes: 27 + extra,
      items: [{ ...dish("Hakka noodles", 185), veg: null }],
      code: "WOK75",
      fees: null,
      rule: pct(75, 150, 149),
    },
  ];
}
// A bookmark refers to the selected combination in this exact synthetic context.
export const bookmarkKey = (ctx: Settings, deal: Deal, basket: Candidate) =>
  JSON.stringify([ctx.account, ctx.source, ctx.area, deal.id, basket.key]);

export function discover(
  ctx: Settings,
  budget: number,
  filters: Filters,
  query: string,
  fastest = false,
  saved?: readonly string[],
): Result[] {
  const q = query.trim().toLowerCase();
  const results: Result[] = [];
  for (const deal of menu(ctx)) {
    if (filters.rate && (deal.rule?.rateBps ?? 0) < filters.rate) continue;
    if (
      filters.cap &&
      (deal.rule?.capPaise ?? deal.rule?.flatPaise ?? 0) < filters.cap
    )
      continue;
    const { choices } = baskets(
      deal.items,
      deal.rule,
      deal.fees,
      budget,
      filters.foodLimit,
      filters.veg,
    );
    const matches = choices.filter(
      (c) =>
        (!filters.within || c.withinBudget === true) &&
        [deal.outlet, deal.code, describe(c.products)].some((label) =>
          label.toLowerCase().includes(q),
        ),
    );
    if (saved) {
      for (const best of matches)
        if (saved.includes(bookmarkKey(ctx, deal, best)))
          results.push({ ...deal, choices: [best], best });
    } else if (matches.length)
      results.push({ ...deal, choices: matches, best: matches[0] });
  }
  const group = (r: Result) =>
    r.best.totalPaise === null ? 2 : r.best.withinBudget ? 0 : 1;
  return results.sort(
    (a, b) =>
      group(a) - group(b) ||
      (fastest ? a.minutes - b.minutes : 0) ||
      (a.best.totalPaise ?? Infinity) - (b.best.totalPaise ?? Infinity) ||
      a.best.products.length - b.best.products.length ||
      a.id.localeCompare(b.id),
  );
}
