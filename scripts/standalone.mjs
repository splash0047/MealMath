// Turn the single-bundle Expo web export into a portable, self-contained demo.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname, join, sep } from "node:path";
const read = (name) => readFileSync(join("dist", name), "utf8");
const html = read("index.html");
const scripts = [...html.matchAll(/<script src="(\/[^"]+)" defer><\/script>/g)];
if (scripts.length !== 1) throw Error("Expected a single Expo web entry point");
const [[tag, path]] = scripts;
let js = read(path);
for (const entry of readdirSync("dist/assets", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const url = file.slice("dist".length).split(sep).join("/");
  const mime = { ".jpg": "image/jpeg", ".ttf": "font/ttf" }[extname(file)];
  if (!mime || !js.includes(url)) throw Error("Unrecognized asset " + url);
  js = js.replaceAll(
    url,
    "data:" + mime + ";base64," + readFileSync(file).toString("base64"),
  );
}
const modules = [
  "react",
  "react-dom",
  "react-native",
  "react-native-web",
  "react-native-svg",
  "react-native-safe-area-context",
  "lucide-react-native",
  "expo",
  "expo-font",
  "@expo/metro-runtime",
  "@expo-google-fonts/dm-sans",
  "@rn-primitives/switch",
  "@radix-ui/react-switch",
  "scheduler",
  "tesseract.js-core",
];
const notices = modules.map(
  (n) => n + "\n" + readFileSync(join("node_modules", n, "LICENSE"), "utf8"),
);
notices.push(
  readFileSync("node_modules/@expo-google-fonts/dm-sans/LICENSE_FONT", "utf8"),
);
notices.push(
  "English traineddata from Tesseract tessdata_fast, Apache 2.0, https://github.com/tesseract-ocr/tessdata_fast",
);
const attribution =
  "<!-- Third-party notices\n" +
  notices.join("\n\n").replaceAll("--", "- -") +
  "\n-->";
const inline =
  "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>";
writeFileSync(
  "dist/MealMath-Demo.html",
  html
    .replace(
      '<script src="/ocr-assets.js"></script>',
      () =>
        "<script>" +
        read("ocr-assets.js").replace(/<\/script/gi, "<\\/script") +
        "</script>",
    )
    .replace(tag, () => attribution + "\n" + inline),
);
