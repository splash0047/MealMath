import { optimize, targetFor } from "../pricing/optimize.ts";
import { MAX_OFFERS, offerText } from "./offers.ts";
import { headline } from "../providers/evidence.ts";
export type Dish = { name: string; unitPaise: number };
export type Reading = {
  banner: string;
  items: Dish[];
  uncertain: boolean;
  offers?: string[];
  methods?: ("local AI" | "rules")[];
};
export type Failure =
  "private" | "unclear" | "multiple" | "menu" | "restricted";
function clean(text: string) {
  if (!text || text.length > 5000) return "unclear";
  if (
    /@|\d(?:[ -]?\d){5}|\b(otp|pin|cvv|password|sign in|log ?in|card|address|phone|payment|bank|upi|checkout|pay now|deliver to|verification|wallet|passcode|account)\b/i.test(
      text,
    )
  )
    return "private";
  const normalized = text
    .normalize("NFKC")
    .replace(/\b(?:rs\.?|inr)\s*(?=\d)/gi, "₹")
    .replace(/₹\s*(?=\d)/g, "₹");
  // Some English OCR models substitute these for the rupee glyph. Mark for review.
  const uncertain = /(?:¥| %)\s*\d/.test(normalized);
  const lines = normalized
    .replace(/(?:¥| %)\s*(?=\d)/g, " ₹")
    .split(/[\r\n]+/)
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (
    lines.some((l) =>
      /\b(only|selected|except|excluding|bogo|buy|new users?|first order|members?|weekends?|cashback|combo only|specific|eligible items|valid on|limited to|plus taxes|excluding taxes)\b/i.test(
        l,
      ),
    )
  )
    return "restricted";
  return { lines, uncertain };
}
export function parseFrame(text: string, menuOnly = false): Reading | Failure {
  const input = clean(text);
  if (typeof input === "string") return input;
  const { lines, uncertain } = input;
  const offers = lines.filter((l) => /\boff\b|\bflat\b|\d\s*%/i.test(l));
  if (offers.length > 1 || (menuOnly && offers.length)) return "multiple";
  const start = lines.indexOf(offers[0]);
  let banner = "",
    end = -1;
  if (!menuOnly) {
    if (start < 0) return "unclear";
    for (let n = 1; n <= 3 && start + n <= lines.length; n++) {
      const token = lines
        .slice(start, start + n)
        .join(" ")
        .replace(/(\d) %/g, "$1%")
        .replace(/\bupto\b/i, "up to")
        .replace(/ on orders?(?: of)? (?=above|from|at least)/i, " ");
      if (headline(token)) {
        banner = token;
        end = start + n;
        break;
      }
    }
    if (!banner) return "unclear";
  }
  const items: Dish[] = [];
  // Many menus put the price immediately below a dish. Pair adjacent lines
  // only when the price is unambiguous. Never infer a missing amount.
  const priceLines = new Set<number>();
  for (const [i, line] of lines.entries()) {
    if ((i >= start && i < end) || priceLines.has(i)) continue;
    let row = line;
    if (
      /^[A-Za-z][A-Za-z &.'()-]{1,42}$/.test(line) &&
      !/^(?:menu|recommended|bestseller|rating|veg|non veg|popular|top picks|reviews|options)$/i.test(
        line,
      ) &&
      /^₹[1-9]\d{0,3}(?:\.00)?$/.test(lines[i + 1] ?? "") &&
      i + 1 !== start
    ) {
      row += " " + lines[i + 1];
      priceLines.add(i + 1);
    }
    if (
      /\b(add|more|tax|gst|total|subtotal|save|saved|fee|delivery|packaging|discount|charges?|cashback|coupon|balance|extra|tip|only|minimum|from|starting|worth|customi[sz]able|pay|price|offer|orders?|above|cart|combo starts|free|sold out|unavailable)\b/i.test(
        line,
      )
    )
      continue;
    const m = row.match(
      /^([A-Za-z][A-Za-z &.'()-]{1,42}?)\s*₹([1-9]\d{0,3})(?:\.00)?$/,
    );
    if (!m) continue;
    const name = m[1].trim();
    if (
      items.some((x) => x.name.toLowerCase() === name.toLowerCase()) ||
      items.length >= 10
    )
      return "unclear";
    items.push({ name, unitPaise: Number(m[2]) * 100 });
  }
  return menuOnly && !items.length ? "menu" : { banner, items, uncertain };
}
// Keep raw OCR, dish prices and the surrounding page off the inference endpoint.
export type Extractor = (
  source: string,
  signal: AbortSignal,
) => Promise<string | null>;
export async function readOffers(
  text: string,
  signal: AbortSignal,
  extract?: Extractor,
): Promise<Reading | Failure> {
  const input = clean(text);
  if (typeof input === "string") return input;
  const { lines, uncertain } = input;
  const sources: string[] = [],
    other: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/%|\b(?:flat|off|save|discount|minimum)\b/i.test(lines[i])) {
      other.push(lines[i]);
      continue;
    }
    let matched = false;
    for (let count = 1; count <= 3 && i + count <= lines.length; count++) {
      const candidate = lines.slice(i, i + count).join(" ");
      if (!offerText(candidate)) continue;
      sources.push(candidate);
      i += count - 1;
      matched = true;
      break;
    }
    if (!matched) return "unclear";
  }
  if (!sources.length) return "unclear";
  if (sources.length > MAX_OFFERS) return "multiple";
  if (
    other.some((s) =>
      /\b(?:above|below|minimum|spend|discount|cap|coupon|terms|conditions|less than|excludes)\b/i.test(
        s,
      ),
    )
  )
    return "restricted";
  const offers: string[] = [],
    methods: NonNullable<Reading["methods"]> = [];
  let useModel = !!extract;
  for (const source of sources) {
    signal.throwIfAborted();
    let banner: string | null = null;
    if (useModel && extract) {
      try {
        banner = await extract(source, signal);
      } catch {
        useModel = false;
      }
      signal.throwIfAborted();
    }
    const usedModel = !!banner;
    if (!banner) {
      const fallback = parseFrame(source);
      if (typeof fallback === "string") return "unclear";
      banner = fallback.banner;
    }
    if (!headline(banner)) return "unclear";
    if (!offers.some((s) => s.toLowerCase() === banner!.toLowerCase())) {
      offers.push(banner);
      methods.push(usedModel ? "local AI" : "rules");
    }
  }
  const menu = parseFrame(other.join("\n"), true);
  if (typeof menu === "string" && menu !== "menu" && other.length) return menu;
  return {
    banner: offers[0],
    offers,
    methods,
    items: typeof menu === "string" ? [] : menu.items,
    uncertain,
  };
}

export function compare(scan: Reading, main: number) {
  const offers = scan.offers ?? [scan.banner];
  if (
    !offers.length ||
    offers.length > MAX_OFFERS ||
    offers.some((b) => !headline(b))
  )
    return null;
  if (!scan.items.length)
    return { target: targetFor(offers[0]), scenarios: [], plainPaise: null };
  if (!scan.items[main]) return null;
  return optimize(scan.items, main, offers);
}
