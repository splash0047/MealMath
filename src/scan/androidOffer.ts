import { grounded, offerText } from "./offers.ts";
import type { Extractor } from "./parse.ts";

declare global {
  interface Window {
    MealMathOffers?: {
      extract(key: string, source: string): void;
      cancel(key: string): void;
    };
  }
}

export function androidExtractor(): Extractor | undefined {
  if (
    typeof window === "undefined" ||
    window.location?.href !== "https://appassets.androidplatform.net/index.html"
  )
    return;
  const bridge = window.MealMathOffers;
  if (!bridge) return;
  return async (raw, signal) => {
    const source = offerText(raw) ?? "";
    if (!source || signal.aborted) return null;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
    const prefix = "terms:" + key + ":";
    return new Promise<string | null>((resolve, reject) => {
      function done() {
        clearTimeout(timer);
        window.removeEventListener("message", receive);
        signal.removeEventListener("abort", cancel);
      }
      function cancel() {
        done();
        reject(Error("Local model unavailable"));
        bridge?.cancel(key);
      }
      function receive(event: MessageEvent) {
        if (typeof event.data !== "string" || !event.data.startsWith(prefix))
          return;
        done();
        try {
          if (event.data.length > 200) return resolve(null);
          const fields = JSON.parse(event.data.slice(prefix.length));
          if (
            !fields ||
            Object.keys(fields).sort().join() !== "discount,minimum,percent"
          )
            return resolve(null);
          const threshold = /\b(?:over|above|more than)\b/.test(source)
            ? "above"
            : "from";
          resolve(grounded(source, { ...fields, threshold }));
        } catch {
          resolve(null);
        }
      }
      const timer = setTimeout(cancel, 75000);
      signal.addEventListener("abort", cancel, { once: true });
      window.addEventListener("message", receive);
      try {
        bridge.extract(key, source);
      } catch {
        cancel();
      }
    });
  };
}
