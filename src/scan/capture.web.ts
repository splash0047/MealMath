import { androidPilot, nativeFrame } from "./pilot.web";
export const appShare = androidPilot;
import { sample, pohaPair } from "./parse";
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
export type Mode = "image" | "share" | "sample" | "pair";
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
function fixture(lines = sample) {
  const c = document.createElement("canvas");
  c.width = 1150;
  c.height = lines.length * 80 + 40;
  const g = c.getContext("2d")!;
  g.fillStyle = "white";
  g.fillRect(0, 0, c.width, c.height);
  g.font = "bold 46px Arial";
  g.fillStyle = "black";
  lines.forEach((s, i) => g.fillText(s, 30, 62 + 80 * i));
  return c;
}
async function choose(signal: AbortSignal) {
  const file = await new Promise<File>((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    const cancel = () => reject(Error("cancel"));
    input.onchange = () =>
      input.files?.[0] ? resolve(input.files[0]) : cancel();
    input.oncancel = cancel;
    signal.addEventListener("abort", cancel, { once: true });
    input.click();
  });
  check(signal);
  if (
    !/^(image\/(png|jpeg|webp))$/.test(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error("size");
  const bitmap = await createImageBitmap(file);
  try {
    check(signal);
    return render(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
async function frame(signal: AbortSignal) {
  if (androidPilot()) {
    const image = await nativeFrame(signal);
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
export async function capture(mode: Mode, signal: AbortSignal) {
  const canvas =
    mode === "sample" || mode === "pair"
      ? fixture(mode === "pair" ? pohaPair : sample)
      : mode === "image"
        ? await choose(signal)
        : await frame(signal);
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
