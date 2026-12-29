import { randomBytes, createHash } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const issuer = "https://mcp.swiggy.com";
export const randomId = () => randomBytes(32).toString("base64url");
export const readTools = Object.freeze([
  "get_addresses",
  "search_menu",
  "search_restaurants",
  "get_restaurant_menu",
  "fetch_food_coupons",
  "get_food_cart",
]);
export class Reconnect extends Error {}
export class RateLimited extends Error {}

export async function registerClient(redirect, request = fetch) {
  if (!/^http:\/\/localhost:\d+\/api\/callback$/.test(redirect))
    throw Error("Local callback required");
  const r = await request(issuer + "/auth/register", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      client_name: "MealMath",
      redirect_uris: [redirect],
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
  });
  if (!r.ok) throw Error("Registration unavailable");
  const body = await r.json();
  if (
    typeof body.client_id !== "string" ||
    !/^[a-zA-Z0-9._:-]{1,256}$/.test(body.client_id) ||
    (body.redirect_uris &&
      (!Array.isArray(body.redirect_uris) ||
        !body.redirect_uris.includes(redirect)))
  )
    throw Error("Invalid registration");
  return body.client_id;
}

export function login(
  clientId,
  redirectUri,
  clock = Date.now,
  request = fetch,
) {
  if (!clientId) throw Error("Swiggy is disabled");
  const verifier = randomId(),
    state = randomId(),
    expires = clock() + 300000;
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "mcp:tools",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  let used = false;
  return {
    url: issuer + "/auth/authorize?" + params,
    async exchange(query) {
      if (
        used ||
        clock() >= expires ||
        query.getAll("state").length !== 1 ||
        query.get("state") !== state
      )
        throw Error("Invalid authorization");
      used = true;
      const code = query.get("code");
      if (!code || query.has("error") || query.getAll("code").length !== 1)
        throw Error("No code");
      const result = await request(issuer + "/auth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          grant_type: "authorization_code",
          client_id: clientId,
          redirect_uri: redirectUri,
          code,
          code_verifier: verifier,
        }),
      });
      if (!result.ok) throw Error("Login failed");
      const body = await result.json();
      if (
        !/^Bearer$/i.test(body.token_type) ||
        typeof body.access_token !== "string" ||
        !body.access_token.trim() ||
        !Number.isSafeInteger(body.expires_in) ||
        body.expires_in <= 0
      )
        throw Error("Invalid response");
      // Short-lived pilot. Do not retain refresh tokens or write credentials to disk.
      return {
        token: body.access_token,
        expires: clock() + Math.min(body.expires_in, 1800) * 1000,
      };
    },
  };
}

export async function logout(token, request = fetch) {
  if (!token) return;
  const r = await request(issuer + "/auth/logout", {
    method: "POST",
    redirect: "error",
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(7000),
  });
  if (!r.ok) throw Error("Could not confirm revocation");
}

export function reader(client, allowed, signal) {
  return async (name, args) => {
    signal.throwIfAborted();
    if (!readTools.includes(name) || !allowed.has(name))
      throw Error("Unavailable read");
    const out = await client.callTool({ name, arguments: args }, undefined, {
      signal,
      timeout: 8000,
    });
    if (out.isError) throw Error("Read refused");
    let body = out.structuredContent;
    if (!body || Object.keys(body).length === 0)
      body = JSON.parse(
        out.content?.find((x) => x.type === "text")?.text ?? "null",
      );
    if (
      !body ||
      typeof body !== "object" ||
      body.success === false ||
      body.error
    )
      throw Error("Read failed");
    return body;
  };
}

export async function withReader(token, signal, fn, request = fetch) {
  const client = new Client({ name: "MealMath", version: "0.2.0" });
  const endpoint = new URL("/food", issuer);
  let issue;
  const transport = new StreamableHTTPClientTransport(endpoint, {
    fetch: async (url, options) => {
      if (String(url) !== endpoint.href) throw Error("Unexpected provider");
      const headers = new Headers(options?.headers);
      headers.set("Authorization", "Bearer " + token);
      const r = await request(url, {
        ...options,
        headers,
        redirect: "error",
        signal: AbortSignal.any(
          [signal, options?.signal, AbortSignal.timeout(12000)].filter(Boolean),
        ),
      });
      if ([401, 419].includes(r.status)) issue = new Reconnect();
      if (r.status === 429) issue = new RateLimited();
      if (issue) throw issue;
      return r;
    },
  });
  try {
    await client.connect(transport, { signal, timeout: 10000 });
    const allowed = new Set();
    let cursor;
    for (let n = 0; n < 5; n++) {
      const page = await client.listTools(cursor ? { cursor } : undefined, {
        signal,
        timeout: 7000,
      });
      for (const tool of page.tools)
        if (readTools.includes(tool.name)) allowed.add(tool.name);
      cursor = page.nextCursor;
      if (!cursor) break;
    }
    const read = reader(client, allowed, signal);
    const result = await fn(async (...args) => {
      if (issue) throw issue;
      try {
        return await read(...args);
      } catch (e) {
        throw issue ?? e;
      }
    });
    if (issue) throw issue;
    return result;
  } catch (e) {
    throw issue ?? e;
  } finally {
    await client.close().catch(() => {});
  }
}
