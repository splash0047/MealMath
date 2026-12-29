// Local, same-origin web pilot. No credentials or checkout tools reach the client.
import { offerText } from "../src/scan/offers.ts";
import { z } from "zod";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createFeed } from "../src/providers/evidence.ts";
import {
  randomId,
  registerClient,
  login,
  logout,
  withReader,
  Reconnect,
  RateLimited,
} from "./swiggy.mjs";
import { addresses, search, currentBill } from "./discovery.mjs";

const directory = new URL("../dist/", import.meta.url);
const lifetime = 120000;
const handle = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const contracts = {
  "/api/search": z.strictObject({
    area: handle,
    query: z.string().trim().max(64),
    foodLimit: z.number().int().min(100).max(1000000),
    veg: z.boolean(),
  }),
  "/api/cart": z.strictObject({ area: handle, handle }),
  "/api/addresses": z.strictObject({}),
  "/api/connect": z.strictObject({}),
  "/api/disconnect": z.strictObject({}),
};
async function jsonBody(req) {
  req.setEncoding("utf8");
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 2048) throw Error("Request too long");
  }
  return JSON.parse(raw);
}
export function configuration(env = process.env) {
  const enabled = env.SWIGGY_ENABLED === "true";
  const clientId = env.SWIGGY_CLIENT_ID?.trim();
  const unit = env.SWIGGY_PRICE_UNIT;
  const dynamic = env.SWIGGY_DYNAMIC_REGISTRATION === "true";
  if (enabled && ((!clientId && !dynamic) || !["INR", "PAISE"].includes(unit)))
    throw Error(
      "Set the registered client ID and confirmed price unit before enabling Swiggy.",
    );
  return { enabled, clientId, unit, dynamic };
}
export function buildServer(
  config = configuration(),
  { clock = Date.now, request = fetch, using = withReader, extract } = {},
) {
  const sessions = new Map();
  let registration;
  let extracting = false;
  function drop(s) {
    sessions.delete(s.sid);
    s.feed?.clear();
    s.controller?.abort();
    s.revoked = true;
    s.places?.clear();
    s.pending = null;
    const token = s.token;
    s.token = null;
    return token;
  }
  function expire() {
    for (const s of sessions.values()) if (s.expires <= clock()) drop(s);
  }
  const server = createServer(async (req, res) => {
    const origin = "http://localhost:" + server.address().port;
    const u = new URL(req.url, origin);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    const send = (status, value) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const fail = (code, error) => send(code, { error });
    const redirect = (path) => {
      res.writeHead(303, { Location: path });
      res.end();
    };
    const cookie = (id, seconds) =>
      res.setHeader(
        "Set-Cookie",
        "mm=" + id + "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" + seconds,
      );
    if (req.headers.host !== new URL(origin).host || u.origin !== origin)
      return fail(403, "origin");
    expire();
    const sid = req.headers.cookie
      ?.split(/; */)
      .find((x) => x.startsWith("mm="))
      ?.slice(3);
    const session = sessions.get(sid);
    const live = () =>
      session?.token &&
      sessions.get(sid) === session &&
      session.expires > clock();
    let controller;
    try {
      if (req.method === "GET") {
        if (u.pathname === "/api/session")
          return send(200, {
            enabled: config.enabled,
            connected: !!live(),
            provider: "Swiggy",
          });
        if (u.pathname === "/api/callback") {
          if (!session?.pending) return redirect("/?pilot=failed");
          const pending = session.pending;
          session.pending = null;
          try {
            const result = await pending.exchange(u.searchParams);
            if (session.revoked || session.expires <= clock())
              throw Error("Expired");
            drop(session);
            const key = randomId();
            sessions.set(key, {
              sid: key,
              ...result,
              places: new Map(),
              feed: createFeed(clock),
            });
            cookie(key, 1800);
            return redirect("/?pilot=connected");
          } catch {
            drop(session);
            return redirect("/?pilot=failed");
          }
        }
        const file = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
        const type =
          file === "index.html"
            ? "text/html"
            : file === "ocr-assets.js" ||
                (file.startsWith("_expo/static/js/web/") &&
                  file.endsWith(".js"))
              ? "application/javascript"
              : file.startsWith("assets/") && file.endsWith(".ttf")
                ? "font/ttf"
                : file.startsWith("assets/") && file.endsWith(".jpg")
                  ? "image/jpeg"
                  : null;
        if (!type || !/^[A-Za-z0-9@_./-]+$/.test(file) || file.includes(".."))
          return fail(404, "missing");
        const buf = await readFile(new URL(file, directory));
        res.writeHead(200, { "Content-Type": type });
        if (extract && file === "index.html") {
          res.end(
            buf
              .toString("utf8")
              .replace(
                "<head>",
                '<head><meta name="mealmath-local" content="enabled">',
              ),
          );
        } else res.end(buf);
        return;
      }
      if (
        req.method !== "POST" ||
        req.headers.origin !== origin ||
        req.headers["content-type"] !== "application/json"
      )
        return fail(403, "origin");
      if (u.pathname === "/api/offers/extract") {
        if (!extract) return fail(403, "disabled");
        const input = z
          .strictObject({ source: z.string().min(1).max(150) })
          .safeParse(await jsonBody(req).catch(() => null));
        const source = input.success ? offerText(input.data.source) : null;
        if (!source) return fail(400, "unsupported");
        if (extracting) return fail(429, "busy");
        extracting = true;
        const job = new AbortController();
        res.once("close", () => job.abort());
        try {
          const banner = await extract(source, job.signal);
          return send(200, { banner });
        } finally {
          extracting = false;
        }
      }
      if (!config.enabled) return fail(403, "disabled");
      if (!Object.hasOwn(contracts, u.pathname)) return fail(404, "missing");
      const parsed = contracts[u.pathname].safeParse(
        await jsonBody(req).catch(() => null),
      );
      if (!parsed.success) return fail(400, "invalid");
      const body = parsed.data;
      if (u.pathname === "/api/connect") {
        if (live()) return fail(409, "connected");
        if (session) drop(session);
        if (sessions.size >= 64) return fail(429, "busy");
        // Only a user's Connect action can request a public OAuth client.
        if (!config.clientId && config.dynamic && !registration) {
          registration = registerClient(
            origin + "/api/callback",
            request,
          ).catch((err) => {
            registration = undefined;
            throw err;
          });
        }
        const key = randomId(),
          pending = login(
            config.clientId || (await registration),
            origin + "/api/callback",
            clock,
            request,
          );
        sessions.set(key, { sid: key, pending, expires: clock() + 300000 });
        cookie(key, 300);
        return send(200, { url: pending.url });
      }
      if (!live()) return fail(401, "reconnect");
      if (u.pathname === "/api/disconnect") {
        const token = drop(session);
        cookie("", 0);
        const revoked = await logout(token, request).then(
          () => true,
          () => false,
        );
        return send(200, { revoked });
      }
      if (!["/api/addresses", "/api/search", "/api/cart"].includes(u.pathname))
        return fail(404, "missing");
      if (session.retryAfter > clock()) return fail(429, "rate_limited");
      session.controller?.abort();
      controller = new AbortController();
      session.controller = controller;
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(35000),
      ]);
      const run = async (fn) => {
        const value = await using(session.token, signal, fn, request);
        if (!live() || signal.aborted || session.controller !== controller)
          throw Error("Superseded");
        return value;
      };
      if (u.pathname === "/api/addresses") {
        session.feed.clear();
        session.places.clear();
        const places = await run(addresses);
        session.places = places;
        return send(200, {
          places: [...places].map(([key, { label }]) => ({ key, label })),
        });
      }
      const place = session.places.get(body.area);
      if (!place) return fail(400, "address");
      if (u.pathname === "/api/search") {
        const { query, foodLimit, veg } = body;

        // This is a discovery generation, not an authenticated bill binding.
        const scope = {
          provider: "Swiggy",
          connection: sid,
          area: body.area,
          membership: "unknown",
          payment: "COD",
          channel: "food-mcp",
          cartRevision: randomId(),
        };
        session.scope = scope;
        let error;
        const status = await session.feed.refresh(scope, async () => {
          const observedAt = clock();
          try {
            const result = await run((read) =>
              search(read, {
                ...place,
                query: query.trim(),
                unit: config.unit,
                foodLimit,
                veg,
              }),
            );
            return {
              ...result,
              scope,
              observedAt,
              expiresAt: Math.min(session.expires, observedAt + lifetime),
            };
          } catch (e) {
            error = e;
            throw e;
          }
        });
        if (error) throw error;
        const page = session.feed.get(scope);
        if (!live() || !page || !["ready", "partial"].includes(status))
          return fail(409, "refresh");
        return send(200, {
          observedAt: page.observedAt,
          expiresAt: page.expiresAt,
          partial: page.partial,
          rows: page.rows.map((x) => x.card),
        });
      }
      const scope = session.scope;
      const page = scope?.area === body.area ? session.feed.get(scope) : null;
      const match = page?.rows.find((x) => x.card.handle === body.handle);
      if (!match) return fail(409, "refresh");
      const raw = await run((read) =>
        read("get_food_cart", { addressId: place.addressId }),
      );
      if (!session.feed.get(scope)) return fail(409, "refresh");
      return send(
        200,
        currentBill(raw, match.selection, place.addressId, config.unit),
      );
    } catch (e) {
      if (session && session.controller !== controller && controller)
        return fail(409, "refresh");
      if (session && e instanceof Reconnect) {
        drop(session);
        cookie("", 0);
        return fail(401, "reconnect");
      }
      if (session && e instanceof RateLimited) {
        session.retryAfter = clock() + 60000;
        return fail(429, "rate_limited");
      }
      return fail(502, "unavailable");
    }
  });
  const timer = setInterval(expire, 30000);
  timer.unref();
  server.on("close", () => {
    clearInterval(timer);
    for (const s of sessions.values()) drop(s);
  });
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const config = configuration();
  const server = buildServer(config);
  server.listen(43127, "127.0.0.1", () =>
    console.log(
      "MealMath at http://localhost:43127 · Swiggy " +
        (config.enabled ? "configured" : "disabled"),
    ),
  );
}
