import { explore, headline } from "../providers/evidence.ts";
export type Dish = { name: string; unitPaise: number };
export type Reading = { banner: string; items: Dish[]; uncertain: boolean };
export const sample = [
  "70% OFF UP TO RS 100 ABOVE RS 99",
  "Kanda Poha Rs 120",
  "Vada Pav Rs 40",
];
export type Failure = "private" | "unclear" | "multiple" | "menu";
export function parseFrame(text: string, menuOnly = false): Reading | Failure {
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
  for (const [i, line] of lines.entries()) {
    if (i >= start && i < end) continue;
    if (
      /\b(add|more|tax|gst|total|subtotal|save|saved|fee|delivery|packaging|discount|charges?|cashback|coupon|balance|extra|tip|only|minimum|from|starting|worth|customi[sz]able|pay|price|offer|orders?|above|cart|combo starts|free|sold out|unavailable)\b/i.test(
        line,
      )
    )
      continue;
    const m = line.match(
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
export function compare(scan: Reading, main: number) {
  const rule = headline(scan.banner);
  if (!rule) return null;
  const minimum = rule.minimumPaise + (rule.comparator === "gte" ? 0 : 100);
  const target =
    rule.rateBps && rule.capPaise
      ? Math.max(minimum, Math.ceil((rule.capPaise * 100) / rule.rateBps) * 100)
      : Math.max(minimum, rule.flatPaise ?? 0);
  const menu = scan.items.map((x, i) => ({
    ...x,
    sku: String(i),
    main: i === main,
    available: true,
    veg: null,
    max: 1,
    resolved: true,
    offerEligible: null,
  }));
  const result = explore(menu, String(main), scan.banner, 3000000);
  return { target, scenarios: result.scenarios };
}
