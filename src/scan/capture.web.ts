import { androidPilot, nativeFrame } from "./pilot.web";
export const appShare = androidPilot;

declare global {
  interface Window {
    mealMathOCR?: string;
  }
}
export const browser = true;
export const available = () => typeof window.mealMathOCR === "string";
export const live = () =>
  androidPilot() ||
  (!!navigator.mediaDevices?.getDisplayMedia && window.isSecureContext);
export type Mode = "share";
function check(signal: AbortSignal) {
  if (signal.aborted) throw Error("cancel");
}
function render(source: CanvasImageSource, w: number, h: number) {
  if (!w || !h || w * h > 16000000 || w > 8192 || h > 8192) throw Error("size");
  const canvas = document.createElement("canvas");
  const scale = Math.min(
    2,
    Math.sqrt(4000000 / (w * h)),
    3200 / Math.max(w, h),
  );
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "white";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}
async function frame(signal: AbortSignal, progress: (v: string) => void) {
  if (androidPilot()) {
    const image = await nativeFrame(signal, progress);
    try {
      check(signal);
      return render(image, image.width, image.height);
    } finally {
      image.close();
    }
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: false,
    monitorTypeSurfaces: "exclude",
    selfBrowserSurface: "exclude",
    surfaceSwitching: "exclude",
  } as DisplayMediaStreamOptions);
  const video = document.createElement("video");
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    check(signal);
    const track = stream.getVideoTracks()[0];
    if (
      !["browser", "window"].includes(track?.getSettings().displaySurface ?? "")
    )
      throw Error("surface");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await new Promise<void>((resolve, reject) => {
      const cancel = () => {
        stop();
        reject(Error("cancel"));
      };
      timer = setTimeout(cancel, 5000);
      signal.addEventListener("abort", cancel, { once: true });
      track.addEventListener("ended", cancel, { once: true });
      video.onloadeddata = () => resolve();
      video.play().catch(cancel);
    });
    check(signal);
    return render(video, video.videoWidth, video.videoHeight);
  } finally {
    clearTimeout(timer);
    stop();
    video.srcObject = null;
  }
}
export async function capture(
  mode: Mode,
  signal: AbortSignal,
  progress: (v: string) => void = () => {},
) {
  if (mode !== "share" || !available()) throw Error("unavailable");
  const canvas = await frame(signal, progress);
  progress("Sharing stopped. Reading the screen…");
  try {
    check(signal);
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error()))),
    );
    const bytes = await png.arrayBuffer();
    check(signal);
    const url = URL.createObjectURL(
      new Blob([window.mealMathOCR!], { type: "text/javascript" }),
    );
    try {
      const worker = new Worker(url);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await new Promise<string>((resolve, reject) => {
          const fail = () => reject(Error("ocr"));
          timer = setTimeout(fail, 20000);
          signal.addEventListener("abort", fail, { once: true });
          worker.onerror = fail;
          worker.onmessage = (e) =>
            typeof e.data === "string" ? resolve(e.data) : fail();
          worker.postMessage(bytes, [bytes]);
        });
      } finally {
        clearTimeout(timer);
        worker.terminate();
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
}
