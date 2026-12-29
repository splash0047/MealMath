import { androidExtractor } from "./androidOffer";
import type { Extractor } from "./parse";
export function localExtractor(): Extractor | undefined {
  const android = androidExtractor();
  if (android) return android;
  if (
    typeof document === "undefined" ||
    typeof location === "undefined" ||
    location.hostname !== "localhost" ||
    location.protocol !== "http:" ||
    !document.querySelector('meta[name="mealmath-local"][content="enabled"]')
  )
    return undefined;
  return async (source, signal) => {
    const res = await fetch("/api/offers/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
      signal,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    });
    if (!res.ok) throw Error("Local model unavailable");
    const result = await res.json();
    return typeof result.banner === "string" ? result.banner : null;
  };
}
