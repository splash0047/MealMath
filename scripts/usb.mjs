// Read only fixed stage names from the foreground MealMath test process.
import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const stages = new Set([
  "picker",
  "granted",
  "frame",
  "delivered",
  "reading",
  "extracted",
  "review",
  "unreadable",
  "cancel",
  "blank",
  "timeout",
  "stopped",
  "unavailable",
]);
export function stage(line) {
  const value = line.trim();
  return stages.has(value) ? value : null;
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const proc = spawnSync("adb", ["shell", "pidof", "-s", "app.mealmath.scan"], {
    encoding: "utf8",
  });
  const pid = proc.stdout?.trim();
  if (proc.error || proc.status !== 0 || !/^\d+$/.test(pid)) {
    console.error(
      proc.error?.code === "ENOENT"
        ? "Add Android platform-tools (adb) to PATH."
        : "Open MealMath 0.4 on one authorized USB debugging device. Check adb devices.",
    );
    process.exitCode = 1;
  } else {
    console.log("Waiting for MealMath scan stages. Press Ctrl+C to stop.");
    const child = spawn(
      "adb",
      [
        "logcat",
        "--pid=" + pid,
        "-T",
        "1",
        "-v",
        "raw",
        "MealMathScan:I",
        "*:S",
      ],
      { stdio: ["ignore", "pipe", "ignore"] },
    );
    createInterface({ input: child.stdout }).on("line", (line) => {
      const value = stage(line);
      if (value) console.log(new Date().toLocaleTimeString(), value);
    });
    child.on("exit", (code) => {
      if (code) process.exitCode = 1;
    });
    child.on("error", () => {
      console.error("Could not start adb logcat.");
      process.exitCode = 1;
    });
  }
}
