import { requireOptionalNativeModule } from "expo";
export type Mode = "image" | "share" | "sample" | "pair";
const native = requireOptionalNativeModule<{
  capture: () => Promise<string>;
  cancel: () => void;
  supported: boolean;
}>("MealMathScan");
export const browser = false;
export const appShare = () => true;
export const live = () => __DEV__ && native?.supported === true;
export const available = live;
export async function capture(mode: Mode, signal: AbortSignal) {
  if (!live() || !native || mode !== "share") throw Error("unavailable");
  const cancel = () => native.cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    return await native.capture();
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
