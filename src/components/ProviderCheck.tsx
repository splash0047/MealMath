import { useEffect, useState, useRef } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  TextInput,
  View,
} from "react-native";
import { Txt, Tap, Primary, Option, useTheme, row } from "./ui";
import { rupees } from "../pricing/menu";

type Card = {
  handle: string;
  destination: string | null;
  outlet: string;
  dish: string;
  unitPaise: number;
  note: string;
  terms: string | null;
  options: {
    name: string;
    food: number;
    conditional: number;
    discount: number;
  }[];
};
type Results = {
  observedAt: number;
  expiresAt: number;
  partial: boolean;
  rows: Card[];
};
type Bill =
  | { matched: false }
  | {
      matched: true;
      items: string[];
      subtotal: number;
      discount: number;
      fees: number;
      delivery: number;
      total: number;
    };
type Place = { key: string; label: string };
type Mode = "loading" | "unavailable" | "offline" | "ready" | "connected";
const local =
  Platform.OS === "web" &&
  typeof location !== "undefined" &&
  location.hostname === "localhost" &&
  location.protocol === "http:";
export const returnedFromLogin = () =>
  local && new URLSearchParams(location.search).has("pilot");

async function api<T>(
  route: string,
  signal: AbortSignal,
  body?: unknown,
): Promise<T> {
  const res = await fetch("/api/" + route, {
    signal,
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
export function ProviderCheck({
  sample,
  initialQuery,
  foodLimit,
  veg,
}: {
  sample: () => void;
  initialQuery: string;
  foodLimit: number;
  veg: boolean;
}) {
  const t = useTheme();
  const [mode, setMode] = useState<Mode>(local ? "loading" : "offline");
  const [places, setPlaces] = useState<Place[]>([]),
    [area, setArea] = useState("");
  const [query, setQuery] = useState(initialQuery.trim().slice(0, 64));
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [page, setPage] = useState<Results | null>(null);
  const [bill, setBill] = useState<{ key: string; data: Bill } | null>(null);
  const active = useRef<AbortController | null>(null);
  const expireAt = useRef(0);
  function cancel() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
  }
  function reset() {
    cancel();
    setPage(null);
    setBill(null);
    expireAt.current = 0;
    setMessage("");
  }
  function expire() {
    if (expireAt.current && Date.now() >= expireAt.current) {
      reset();
      setMessage("Prices expired. Search again.");
    }
  }
  async function run(task: (signal: AbortSignal) => Promise<void>) {
    cancel();
    setBusy(true);
    setMessage("");
    const control = new AbortController();
    active.current = control;
    try {
      await task(control.signal);
    } catch (e) {
      if (control.signal.aborted) return;
      const status = e instanceof Error ? e.message : "";
      setPage(null);
      setBill(null);
      if (status === "401") {
        setMode("ready");
        setPlaces([]);
        setArea("");
      } else setMode((m) => (m === "loading" ? "unavailable" : m));
      setMessage(
        status === "401"
          ? "Session expired. Connect again."
          : status === "409"
            ? "Results changed. Refresh and retry."
            : status === "429"
              ? "Swiggy is busy. Try again in a minute."
              : "Could not complete the check. Retry or reopen this screen.",
      );
    } finally {
      if (active.current === control) setBusy(false);
    }
  }
  async function loadPlaces(signal: AbortSignal) {
    setPlaces([]);
    setArea("");
    setPage(null);
    setBill(null);
    const result = await api<{ places: Place[] }>("addresses", signal, {});
    if (!signal.aborted) {
      setPlaces(result.places);
      if (!result.places.length)
        setMessage("No saved addresses returned. Add one in Swiggy first.");
    }
  }
  useEffect(() => {
    if (!local) return;
    const failed =
      new URLSearchParams(location.search).get("pilot") === "failed";
    if (returnedFromLogin()) history.replaceState(null, "", "/");
    void run(async (signal) => {
      const s = await api<{
        enabled: boolean;
        connected: boolean;
        provider: string;
      }>("session", signal);
      if (signal.aborted) return;
      if (s.provider !== "Swiggy") throw Error("invalid");
      setMode(s.connected ? "connected" : s.enabled ? "ready" : "offline");
      if (failed) setMessage("Swiggy sign-in was cancelled or expired.");
      if (s.connected) await loadPlaces(signal);
    });
    const timer = setInterval(expire, 1000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") reset();
      else expire();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
      active.current?.abort();
    };
  }, []);
  const connect = () =>
    run(async (signal) => {
      const { url } = await api<{ url: string }>("connect", signal, {});
      const dest = new URL(url);
      if (
        dest.origin !== "https://mcp.swiggy.com" ||
        dest.pathname !== "/auth/authorize"
      )
        throw Error("invalid");
      if (!signal.aborted) location.assign(url);
    });
  const search = () => {
    reset();
    if (!area) {
      setMessage("Choose a saved address first.");
      return;
    }
    void run(async (signal) => {
      const p = await api<Results>("search", signal, {
        area,
        query: query.trim(),
        foodLimit,
        veg,
      });
      if (signal.aborted) return;
      expireAt.current = p.expiresAt;
      setPage(p);
      expire();
    });
  };
  const disconnect = () => {
    reset();
    setPlaces([]);
    setArea("");
    void run(async (signal) => {
      const r = await api<{ revoked: boolean }>("disconnect", signal, {});
      if (!signal.aborted) {
        setMode("ready");
        setMessage(
          r.revoked
            ? "Disconnected."
            : "Local session cleared. Provider revocation could not be confirmed.",
        );
      }
    });
  };
  const check = (key: string) => {
    setBill(null);
    void run(async (signal) => {
      const data = await api<Bill>("cart", signal, { area, handle: key });
      if (!signal.aborted) {
        setBill({ key, data });
        expire();
      }
    });
  };
  return (
    <>
      <View
        style={{
          backgroundColor: t.soft,
          padding: 14,
          borderRadius: 15,
          gap: 6,
        }}
      >
        <Txt weight="heavy" color={t.primary}>
          {mode === "connected"
            ? "Swiggy connected"
            : "Swiggy · Read-only pilot"}
        </Txt>
        <Txt size={14}>
          {mode === "connected"
            ? "Uses your saved address and COD-compatible offers. Existing-cart checks run only when you request them."
            : "Swiggy handles login. MealMath never asks for your OTP, adds food or changes coupons."}
        </Txt>
      </View>
      {mode === "offline" && (
        <Txt color={t.muted}>
          Live access is off in this build. You can explore sample baskets
          without signing in.
        </Txt>
      )}
      {mode === "ready" && !busy && (
        <Primary label="Connect Swiggy" onPress={connect} />
      )}
      {mode === "connected" && (
        <>
          <Txt weight="bold">Choose a saved address</Txt>
          <Txt color={t.muted} size={13}>
            Numbers follow Swiggy’s saved address order. Skip the check if you
            are unsure which is yours.
          </Txt>
          {places.map((p) => (
            <Option
              key={p.key}
              label={p.label}
              selected={area === p.key}
              action={() => {
                reset();
                setArea(p.key);
              }}
            />
          ))}
          {!places.length && !busy && (
            <Primary label="Reload addresses" onPress={() => run(loadPlaces)} />
          )}
          <TextInput
            accessibilityLabel="Dish to check"
            maxLength={64}
            style={{
              color: t.ink,
              fontFamily: "medium",
              backgroundColor: t.bg,
              padding: 15,
              borderRadius: 14,
              fontSize: 16,
            }}
            value={query}
            onChangeText={(s) => {
              reset();
              setQuery(s);
            }}
            onSubmitEditing={search}
            placeholder="All nearby meals or e.g. poha"
            placeholderTextColor={t.muted}
          />
          <Txt color={t.muted} size={13}>
            Up to {rupees(foodLimit)} in food ·{" "}
            {veg ? "Vegetarian only" : "All diets"} · Up to 3 outlets. Only
            simple items can be combined.
          </Txt>
          {!busy && (
            <Primary
              label={
                page
                  ? "Refresh offers"
                  : query.trim()
                    ? "Find Swiggy offers"
                    : "Find nearby offers"
              }
              onPress={search}
            />
          )}
        </>
      )}
      {busy && (
        <View style={[row, { gap: 10 }]}>
          <ActivityIndicator color={t.primary} />
          <Txt>Checking Swiggy…</Txt>
        </View>
      )}
      {message !== "" && <Txt accessibilityRole="alert">{message}</Txt>}
      {page && page.rows.length === 0 && (
        <Txt>
          No suitable dishes in this batch. Try a specific dish or adjust the
          food limit.
        </Txt>
      )}
      {page && (
        <>
          <Txt weight="bold">
            {page.rows.length} {page.rows.length === 1 ? "outlet" : "outlets"} ·{" "}
            {page.partial ? "Partial results" : "First page"} ·{" "}
            {new Date(page.observedAt).toLocaleTimeString()}
          </Txt>
          <Txt size={13} color={t.muted}>
            Possible savings exclude fees and depend on eligibility. These
            results stay outside your budget matches.
          </Txt>
          {page.rows.map((c) => (
            <View
              key={c.handle}
              style={{
                padding: 15,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: t.line,
                gap: 9,
              }}
            >
              <Txt weight="heavy" size={18}>
                {c.outlet}
              </Txt>
              <Txt>
                {c.dish} · {rupees(c.unitPaise)} listed
              </Txt>
              {c.terms && (
                <Txt weight="bold" color={t.primary}>
                  {c.terms}
                </Txt>
              )}
              <Txt color={t.muted} size={14}>
                {c.note}
              </Txt>
              {c.options.map((option, i) => (
                <View
                  key={i}
                  style={{
                    backgroundColor: t.soft,
                    padding: 10,
                    borderRadius: 12,
                    gap: 4,
                  }}
                >
                  <Txt weight="bold">{option.name}</Txt>
                  <Txt size={13}>
                    {rupees(option.food)} − {rupees(option.discount)} ={" "}
                    {rupees(option.conditional)} before fees if eligible
                  </Txt>
                </View>
              ))}
              {c.destination && !busy && (
                <Tap
                  accessibilityLabel={"Open outlet " + c.outlet}
                  style={{ paddingVertical: 10 }}
                  onPress={() => {
                    if (Date.now() >= expireAt.current) {
                      expire();
                      return;
                    }
                    const target = new URL(c.destination!);
                    if (
                      target.origin === "https://www.swiggy.com" &&
                      target.pathname.startsWith("/city/")
                    )
                      Linking.openURL(target.href).catch(() =>
                        setMessage("Could not open Swiggy."),
                      );
                  }}
                >
                  <Txt color={t.primary} weight="bold">
                    Open outlet in Swiggy ↗
                  </Txt>
                </Tap>
              )}
              {!busy && (
                <Tap
                  accessibilityLabel={"Check existing cart at " + c.outlet}
                  style={{ paddingVertical: 10 }}
                  onPress={() => check(c.handle)}
                >
                  <Txt color={t.primary} weight="bold">
                    Check my existing cart
                  </Txt>
                </Tap>
              )}
              {bill?.key === c.handle &&
                (bill.data.matched ? (
                  <View style={{ gap: 4 }}>
                    <Txt weight="heavy">
                      Current Swiggy cart · {rupees(bill.data.total)}
                    </Txt>
                    <Txt size={14}>
                      {bill.data.items.join(" + ")} ·{" "}
                      {rupees(bill.data.subtotal)}
                    </Txt>
                    <Txt size={13}>
                      Coupon −{rupees(bill.data.discount)} · Delivery{" "}
                      {rupees(bill.data.delivery)} · Taxes and charges{" "}
                      {rupees(bill.data.fees)}
                    </Txt>
                    <Txt size={13} color={t.muted}>
                      Recheck in Swiggy before paying.
                    </Txt>
                  </View>
                ) : (
                  <Txt size={14}>
                    No matching discounted bill could be confirmed. Your cart is
                    unchanged.
                  </Txt>
                ))}
            </View>
          ))}
          <Primary
            label="Open Swiggy home"
            onPress={() =>
              Linking.openURL("https://www.swiggy.com/").catch(() =>
                setMessage("Unable to open Swiggy."),
              )
            }
          />
        </>
      )}
      {mode === "connected" && !busy && (
        <Tap
          accessibilityLabel="Disconnect Swiggy"
          style={{ paddingVertical: 12 }}
          onPress={disconnect}
        >
          <Txt color={t.primary} weight="bold">
            Disconnect Swiggy
          </Txt>
        </Tap>
      )}
      {mode !== "connected" && mode !== "loading" && (
        <>
          <Option
            label="Try the poha example"
            selected={false}
            subtitle="Sample prices · See why the larger discount can cost more"
            action={sample}
          />
          <Txt color={t.muted} size={14}>
            Zomato · Demo only. Partner access is pending.
          </Txt>
        </>
      )}
    </>
  );
}
