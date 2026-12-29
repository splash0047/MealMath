// Fixture-only boundary for a future partner feed. There is deliberately no HTTP
// route or production connection for Zomato. No third-party MCP calls.
import { z } from "zod";
import { explore } from "../src/providers/evidence.ts";
const label = z.string().trim().min(1).max(160);
const stamp = z.object({
  connection: label,
  area: label,
  outlet: label,
  revision: label,
  expiresAt: z.number().int().positive(),
});
const listing = stamp.extend({ serviceable: z.literal(true), banner: label });
const catalogue = stamp.extend({
  currency: z.literal("INR"),
  unit: z.literal("paise"),
  items: z
    .array(
      z.object({
        sku: label,
        name: label,
        unitPaise: z.number().int().positive().max(1e8),
        main: z.boolean(),
        resolved: z.boolean(),
        available: z.boolean(),
        veg: z.boolean().nullable(),
        max: z.number().int().min(1).max(3),
        offerEligible: z.boolean().nullable(),
      }),
    )
    .max(500),
});
export function partnerScenarios(
  offer,
  menu,
  pinned,
  foodLimit,
  now = Date.now(),
) {
  const a = listing.safeParse(offer),
    b = catalogue.safeParse(menu);
  if (!a.success || !b.success || !Number.isSafeInteger(now)) return null;
  const x = a.data,
    y = b.data;
  if (
    ["connection", "area", "outlet", "revision"].some((k) => x[k] !== y[k]) ||
    Math.min(x.expiresAt, y.expiresAt) <= now ||
    new Set(y.items.map((i) => i.sku)).size !== y.items.length
  )
    return null;
  return explore(y.items, pinned, x.banner, foodLimit);
}
