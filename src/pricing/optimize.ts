import { price } from "./engine.ts";
import { headline } from "../providers/evidence.ts";
import { MAX_OFFERS } from "../scan/offers.ts";

type Item = { unitPaise: number; max?: number };
type Choice = {
  items: string[];
  offer: string;
  foodPaise: number;
  hypotheticalDiscountPaise: number;
  ifEligibleBeforeFeesPaise: number;
  totalPaise: null;
  withinBudget: null;
};
export function targetFor(banner: string) {
  const rule = headline(banner);
  if (!rule) throw Error("Unrecognized offer");
  const minimum = rule.minimumPaise + (rule.comparator === "gte" ? 0 : 100);
  return rule.rateBps && rule.capPaise
    ? Math.max(minimum, Math.ceil((rule.capPaise * 100) / rule.rateBps) * 100)
    : Math.max(minimum, rule.flatPaise ?? 0);
}

function rank(a: Choice, b: Choice) {
  return (
    a.ifEligibleBeforeFeesPaise - b.ifEligibleBeforeFeesPaise ||
    a.items.length - b.items.length ||
    a.foodPaise - b.foodPaise ||
    a.items.join(",").localeCompare(b.items.join(",")) ||
    a.offer.localeCompare(b.offer)
  );
}

// One restaurant, one pinned dish and one coupon at a time. Max quantities must
// be explicit. Other charges and actual item eligibility are unknown for scans.
export function optimize(
  items: readonly Item[],
  main: number,
  banners: readonly string[],
  limit = 8,
) {
  if (
    !Number.isInteger(main) ||
    !items[main] ||
    items.length > 40 ||
    !banners.length ||
    banners.length > MAX_OFFERS ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    items.some(
      (x) =>
        !Number.isSafeInteger(x.unitPaise) ||
        x.unitPaise < 1 ||
        x.unitPaise > 10000000 ||
        !Number.isInteger(x.max ?? 1) ||
        (x.max ?? 1) < 1 ||
        (x.max ?? 1) > 3,
    )
  )
    throw RangeError("Invalid scan search");
  const rules = [...new Set(banners)].map((offer) => {
    const rule = headline(offer);
    if (!rule) throw Error("Missing offer terms");
    return { offer, rule };
  });
  const largestCap = Math.max(
    ...rules.map(({ rule }) => rule.capPaise ?? rule.flatPaise ?? 0),
  );
  const order = items
    .map((_, i) => i)
    .sort((a, b) => items[a].unitPaise - items[b].unitPaise || a - b);
  const best: Choice[] = [];
  const stack = [main];
  function visit(start: number, food: number) {
    const lines = stack.map((i) => ({
      sku: String(i),
      unitPaise: items[i].unitPaise,
      eligible: true,
      quantity: 1,
    }));
    // Same basket, lowest conditional food price. Never stack offers.
    let winner: Choice | undefined;
    for (const { offer, rule } of rules) {
      const { discountPaise: off } = price({
        items: lines,
        rule,
        feesPaise: null,
        budgetPaise: 0,
      });
      if (!off) continue;
      const choice: Choice = {
        items: lines.map((x) => x.sku),
        offer,
        foodPaise: food,
        hypotheticalDiscountPaise: off,
        ifEligibleBeforeFeesPaise: food - off,
        totalPaise: null,
        withinBudget: null,
      };
      if (!winner || rank(choice, winner) < 0) winner = choice;
    }
    if (winner) {
      best.push(winner);
      best.sort(rank);
      if (best.length > limit) best.pop();
    }
    if (stack.length === 3) return;
    for (let pos = start; pos < order.length; pos++) {
      const i = order[pos],
        next = food + items[i].unitPaise;
      // Every descendant costs at least next minus the largest possible discount.
      // Prices are sorted, so the bound holds for all remaining siblings too.
      if (
        best.length === limit &&
        next - largestCap > best[limit - 1].ifEligibleBeforeFeesPaise
      )
        break;
      if (stack.filter((index) => index === i).length >= (items[i].max ?? 1))
        continue;
      stack.push(i);
      visit(pos, next);
      stack.pop();
    }
  }
  visit(0, items[main].unitPaise);
  return {
    scenarios: best,
    target: targetFor(best[0]?.offer ?? banners[0]),
    plainPaise: items[main].unitPaise,
  };
}
