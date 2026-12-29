import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { buildServer } from "./index.mjs";
import { infer } from "./extract.mjs";

const digest =
  "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db";
export async function startModel() {
  const file = resolve(
    process.env.MEALMATH_MODEL ?? "models/qwen2.5-0.5b-instruct-q4_k_m.gguf",
  );
  const hash = createHash("sha256");
  for await (const buf of createReadStream(file)) hash.update(buf);
  if (hash.digest("hex") !== digest)
    throw Error("Model checksum mismatch. See docs/Hybrid.md.");
  const key = randomUUID();
  const env = { LLAMA_API_KEY: key };
  for (const k of [
    "PATH",
    "Path",
    "SystemRoot",
    "TEMP",
    "TMP",
    "HOME",
    "LD_LIBRARY_PATH",
    "DYLD_LIBRARY_PATH",
  ])
    if (process.env[k]) env[k] = process.env[k];
  const child = spawn(
    process.env.LLAMA_SERVER ?? "llama-server",
    [
      "-m",
      file,
      "--host",
      "127.0.0.1",
      "--port",
      "8091",
      "--alias",
      "mealmath",
      "-c",
      "2048",
      "-np",
      "1",
      "-t",
      "2",
      "-tb",
      "2",
      "--no-webui",
      "--log-disable",
    ],
    { stdio: "ignore", env },
  );
  let ended = false;
  child.on("error", () => {
    ended = true;
  });
  child.on("exit", () => {
    ended = true;
  });
  const stop = () => {
    if (!ended) child.kill();
  };
  try {
    for (let attempt = 0; attempt < 120 && !ended; attempt++) {
      await sleep(500);
      const ready = await fetch("http://127.0.0.1:8091/health", {
        redirect: "error",
        signal: AbortSignal.timeout(1000),
      }).catch(() => null);
      if (!ready?.ok) continue;
      const result = await fetch("http://127.0.0.1:8091/v1/models", {
        headers: { authorization: "Bearer " + key },
        redirect: "error",
        signal: AbortSignal.timeout(2000),
      });
      if (
        result.ok &&
        (await result.json()).data?.some((x) => x.id === "mealmath") &&
        !ended
      ) {
        return {
          stop,
          extract: (source, signal) => {
            if (ended) throw Error("Stopped");
            return infer(source, { signal, key });
          },
        };
      }
      break;
    }
    throw Error(
      "Local model failed to start. Check LLAMA_SERVER and port 8091.",
    );
  } catch (err) {
    stop();
    throw err;
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const model = await startModel();
  const app = buildServer({ enabled: false }, { extract: model.extract });
  const stop = () => {
    model.stop();
    app.close();
    app.closeAllConnections();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  process.once("exit", model.stop);
  app.on("error", (err) => {
    model.stop();
    throw err;
  });
  app.listen(43127, "127.0.0.1", () =>
    console.log(
      "MealMath at http://localhost:43127 · Local Qwen extraction · Provider connections disabled",
    ),
  );
}
