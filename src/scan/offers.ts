import { headline } from "../providers/evidence.ts";

// A frame can contain arbitrary text. Only short, constrained offer phrases may
// leave the OCR client for the optional loopback model. No names, images or menu.
export const MAX_OFFERS = 4;
export function offerText(text: string): string | null {
  const s = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\b(?:rs\.?|inr)\s*(?=\d)/g, "₹")
    .replace(/₹\s+/g, "₹")
    .replace(/\s+/g, " ")
    .trim();
  if (
    !s ||
    s.length > 150 ||
    /[^a-z0-9₹% ,:]/.test(s) ||
    /\d{6}|,\d|\d,\s*\d/.test(s)
  )
    return null;
  const words = s.match(/[a-z]+/g) ?? [];
  const allowed =
    /^(?:get|save|off|flat|up|to|upto|on|orders?|of|above|over|at|least|with|minimum|min|spend|when|you|capped|cap|max|maximum|discount|from|and|cart|value|bill|more|than|for|a|food|total|or)$/;
  if (
    !words.every((w) => allowed.test(w)) ||
    !/\b(?:off|save|flat|discount)\b/.test(s)
  )
    return null;
  if ((s.match(/₹[1-9]\d{0,4}\b/g) ?? []).length !== 2) return null;
  if ((s.match(/\d+/g) ?? []).length !== (s.includes("%") ? 3 : 2)) return null;
  return s;
}
export type Fields = {
  percent: number;
  discount: number;
  minimum: number;
  threshold: "above" | "from";
};
export function grounded(raw: string, value: unknown): string | null {
  const s = offerText(raw);
  if (
    !s ||
    !value ||
    typeof value !== "object" ||
    Object.keys(value).sort().join(",") !== "discount,minimum,percent,threshold"
  )
    return null;
  const { percent, discount, minimum, threshold } = value as Fields;
  if (
    ![percent, discount, minimum].every(Number.isSafeInteger) ||
    percent < 0 ||
    percent > 100 ||
    discount < 1 ||
    minimum < 1 ||
    !["above", "from"].includes(threshold)
  )
    return null;
  const numbers = (s.match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b);
  const proposed = (
    percent ? [percent, discount, minimum] : [discount, minimum]
  ).sort((a, b) => a - b);
  if (
    numbers.join() !== proposed.join() ||
    (s.match(/%/g) ?? []).length !== (percent ? 1 : 0)
  )
    return null;
  // Require independent evidence of the amount associated with each role.
  const cutoffs = [
    ...s.matchAll(
      /\b(above|over|more than|at least|from|min(?:imum)?(?: (?:order|cart|food))?(?: (?:value|total))?(?: spend)?(?: of)?|spend)\s*:?\s*₹(\d+)(?: or more)?/g,
    ),
  ];
  if (cutoffs.length !== 1 || Number(cutoffs[0][2]) !== minimum) return null;
  const strict = ["above", "over", "more than"].includes(cutoffs[0][1]);
  if ((strict ? "above" : "from") !== threshold) return null;
  if (percent) {
    const cap = s.match(
      /\b(?:up to|upto|capped at|cap(?: of)?|max(?:imum)?(?: discount)?(?: of)?)\s*:?\s*₹(\d+)/,
    );
    if (
      !cap ||
      +cap[1] !== discount ||
      Number(s.match(/(\d+)\s*%/)?.[1]) !== percent ||
      /\bflat\b/.test(s)
    )
      return null;
  } else {
    if (
      !new RegExp(
        "(?:\\b(?:flat|save|get) ₹" +
          discount +
          "\\b|₹" +
          discount +
          " off\\b)",
      ).test(s) ||
      /\b(?:up to|upto|cap|capped|max|maximum)\b/.test(s)
    )
      return null;
  }
  const banner =
    (percent
      ? percent + "% off up to ₹" + discount
      : "Flat ₹" + discount + " off") +
    " " +
    threshold +
    " ₹" +
    minimum;
  return headline(banner) ? banner : null;
}
