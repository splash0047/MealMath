// Only the local Android host provides this capability. The OS obtains consent.
declare global {
  interface Window {
    MealMathFrame?: {
      request(key: string): void;
      cancel(key: string): void;
      progress?(value: string): void;
    };
  }
}
export const androidPilot = () =>
  location.origin === "https://appassets.androidplatform.net" &&
  !!window.MealMathFrame;

export async function nativeFrame(
  signal: AbortSignal,
  progress: (v: string) => void = () => {},
) {
  const bridge = window.MealMathFrame;
  if (!androidPilot() || !bridge || signal.aborted) throw Error("cancel");
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  const jpeg = await new Promise<string>((resolve, reject) => {
    let chunks = "";
    function done() {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", cancel);
    }
    function cancel() {
      done();
      reject(Error("cancel"));
      bridge?.cancel(key);
    }
    function receive(event: MessageEvent) {
      if (typeof event.data !== "string" || !event.data.startsWith(key + ":"))
        return;
      const data = event.data.slice(33);
      if (data === "!waiting") {
        progress("Waiting for a visible restaurant screen…");
        return;
      }
      if (data.startsWith("+")) {
        if (chunks.length + data.length > 12000001) {
          done();
          reject(Error("size"));
          return;
        }
        chunks += data.slice(1);
        return;
      }
      done();
      const payload = data === "=" ? chunks : data;
      if (payload.startsWith("!")) return reject(Error(payload.slice(1)));
      if (!payload || payload.length > 12000000) reject(Error("cancel"));
      else resolve(payload);
    }
    const timer = setTimeout(() => {
      done();
      reject(Error("timeout"));
      bridge?.cancel(key);
    }, 90000);
    signal.addEventListener("abort", cancel, { once: true });
    window.addEventListener("message", receive);
    try {
      bridge.request(key);
    } catch {
      cancel();
    }
  });
  const data = Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0));
  return createImageBitmap(new Blob([data], { type: "image/jpeg" }));
}
