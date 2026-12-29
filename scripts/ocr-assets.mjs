// Package the engine and English model locally. No URL-based language loader.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const engine = readFileSync(
  "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
  "utf8",
);
const model = gunzipSync(
  readFileSync(
    "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  ),
).toString("base64");
const worker = readFileSync("scripts/ocr-worker.js", "utf8");
const name = "dist/index.html";
const html = readFileSync(name, "utf8");
const tag = '<script src="/ocr-assets.js"></script>';
writeFileSync(
  "dist/ocr-assets.js",
  "window.mealMathOCR=" +
    JSON.stringify(
      engine + "\nconst english=" + JSON.stringify(model) + ";\n" + worker,
    ) +
    ";",
);
if (!html.includes(tag))
  writeFileSync(name, html.replace("</head>", tag + "</head>"));
