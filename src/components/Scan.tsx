import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View, Linking, Image } from "react-native";
import ScanLine from "lucide-react-native/icons/scan-line";
import {
  available,
  browser,
  appShare,
  live,
  capture,
  type Mode,
} from "../scan/capture";
import { localExtractor } from "../scan/local";
import { compare, parseFrame, readOffers, type Reading } from "../scan/parse";
import { rupees } from "../pricing/menu";
import { Primary, Tap, Txt, useTheme, between, row, Option } from "./ui";

const hints = {
  private:
    "This may contain personal or payment details. Choose a cropped offer only.",
  restricted:
    "This screen includes extra restrictions. Check the terms in the restaurant app before comparing.",
  multiple:
    "Use up to four complete offers from one restaurant. Use only dish names and prices for the second.",
  unclear:
    "Couldn’t read one complete offer. Try a tighter crop with the percentage, cap and minimum or a flat discount.",
  menu: "Use a clear crop showing each dish and its ₹ price on one line.",
  size: "Choose a smaller PNG, JPEG or WebP crop under 8 MB.",
  surface:
    "Choose a single browser tab or window. Full displays are unsupported.",
  cancel: "Scan cancelled. Nothing was added.",
  ocr: "Couldn’t read this frame. Try a smaller, clearer image.",
};
export function Scan() {
  const t = useTheme();
  const extract = localExtractor();
  const [analyzing, setAnalyzing] = useState(false);
  const [scan, setScan] = useState<Reading | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [main, setMain] = useState(0),
    [confirmed, setConfirmed] = useState(false),
    [demo, setDemo] = useState(false);
  const current = useRef<AbortController | null>(null);
  const expires = useRef(0);
  function reset(msg = "") {
    current.current?.abort();
    current.current = null;
    setBusy(false);
    setAnalyzing(false);
    setMessage(msg);
    setConfirmed(false);
    setScan(null);
    setMain(0);
    setDemo(false);
    expires.current = 0;
  }
  useEffect(
    () => () => {
      current.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!scan) return;
    const id = setTimeout(
      () => reset("Scan cleared after two minutes."),
      Math.max(0, expires.current - Date.now()),
    );
    return () => clearTimeout(id);
  }, [scan]);
  async function read(mode: Mode) {
    if (current.current) return;
    const job = new AbortController();
    current.current = job;
    setBusy(true);
    setMessage("");
    try {
      const text = await capture(mode, job.signal);
      if (job.signal.aborted) return;
      setAnalyzing(!!extract && !scan);
      const result = scan
        ? parseFrame(text, true)
        : await readOffers(text, job.signal, extract);
      if (job.signal.aborted) return;
      if (typeof result === "string") {
        setMessage(hints[result]);
        return;
      }
      if (!scan) expires.current = Date.now() + 120000;
      if (Date.now() >= expires.current) {
        reset("Scan expired. Start again.");
        return;
      }
      setDemo(demo || mode === "sample" || mode === "pair");
      setScan(
        scan
          ? {
              ...scan,
              items: result.items,
              uncertain: scan.uncertain || result.uncertain,
            }
          : result,
      );
      setMain(
        Math.max(
          0,
          result.items.findIndex((i) => /poha/i.test(i.name)),
        ),
      );
    } catch (e) {
      if (!job.signal.aborted) {
        const key =
          e instanceof Error
            ? e.name === "NotAllowedError"
              ? "cancel"
              : e.message
            : "ocr";
        setMessage(
          Object.hasOwn(hints, key)
            ? hints[key as keyof typeof hints]
            : hints.ocr,
        );
      }
    } finally {
      if (current.current === job) {
        current.current = null;
        setAnalyzing(false);
        setBusy(false);
      }
    }
  }
  const button = (title: string, action: () => void) => (
    <Tap
      accessibilityLabel={title}
      onPress={action}
      style={{
        backgroundColor: t.soft,
        padding: 13,
        minHeight: 46,
        alignItems: "center",
        borderRadius: 14,
      }}
    >
      <Txt weight="bold" color={t.primary}>
        {title}
      </Txt>
    </Tap>
  );
  const tag = (label: string) => (
    <View style={[row, { gap: 8 }]}>
      <ScanLine size={19} color={t.primary} />
      <Txt size={13} color={t.primary} weight="heavy">
        {label}
      </Txt>
    </View>
  );
  const result = confirmed && scan ? compare(scan, main) : null;
  const links = (
    <View style={[row, { gap: 6 }]}>
      {(["Swiggy", "Zomato"] as const).map((provider) => (
        <Tap
          key={provider}
          accessibilityLabel={"Open " + provider + " home"}
          style={{
            flex: 1,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: t.line,
            borderRadius: 14,
          }}
          onPress={() => {
            const url =
              provider === "Swiggy"
                ? "https://www.swiggy.com/"
                : "https://www.zomato.com/";
            if (browser && !appShare()) {
              window.open(url, "_blank", "noopener,noreferrer");
              return;
            }
            Linking.openURL(url).catch(() =>
              setMessage("Open the provider app directly."),
            );
          }}
        >
          <Txt size={14} color={t.primary} weight="bold">
            {provider} home ↗
          </Txt>
        </Tap>
      ))}
    </View>
  );
  const inputs = (
    <>
      <Txt color={t.muted} size={14}>
        {scan
          ? "Use a menu crop from the same restaurant, account and location. Keep dish names and prices together."
          : "Crop up to four English offers from one restaurant. Include dishes and prices. Leave out logins, payments and personal details."}
      </Txt>
      {extract && !scan && (
        <Txt size={13} weight="bold" color={t.primary}>
          {"Local AI is on. Qwen reads only the offer text on this " +
            (appShare() ? "phone." : "computer.") +
            " No uploads."}
        </Txt>
      )}
      {browser && (
        <Primary
          label={scan ? "Choose menu image" : "Choose screenshot"}
          onPress={() => read("image")}
        />
      )}
      {live() && (
        <>
          {appShare() && (
            <Txt weight="bold">
              Use a test screen. Choose one app in Android. Cancel if only full
              screen is offered. Android shows a sharing indicator. Switch back
              here after capture.
            </Txt>
          )}
          <Txt size={13} color={t.muted}>
            MealMath reads one frame locally and stops sharing before text
            recognition. No audio or upload.
          </Txt>
          {button(
            appShare() ? "Share one app" : "Share one tab or window",
            () => read("share"),
          )}
        </>
      )}
      {!scan && browser && button("Try a poha scan", () => read("sample"))}

      {!scan && links}
    </>
  );
  if (!available())
    return (
      <Txt>
        Open the exported web demo to scan a cropped screenshot. Live Android
        capture needs a supported development build.
      </Txt>
    );
  return (
    <View style={{ gap: 14 }}>
      {busy ? (
        <>
          <ActivityIndicator color={t.primary} />
          <Txt>
            {analyzing
              ? "Reading offer terms with local Qwen…"
              : "Waiting for your selection or reading it on this device…"}
          </Txt>
          {button("Cancel scan", () => reset())}
        </>
      ) : (
        <>
          {message && (
            <Txt accessibilityLiveRegion="polite" weight="bold">
              {message}
            </Txt>
          )}
          {!scan ? (
            <>
              {browser && (
                <Tap
                  accessibilityLabel="Compare two poha offers"
                  onPress={() => read("pair")}
                  style={{
                    padding: 18,
                    borderRadius: 24,
                    overflow: "hidden",
                    backgroundColor: t.bright,
                    gap: 10,
                  }}
                >
                  <Image
                    source={require("../../assets/poha.jpg")}
                    style={{
                      width: 152,
                      height: 152,
                      position: "absolute",
                      right: -38,
                      top: -13,
                      borderRadius: 100,
                    }}
                  />
                  <View style={{ width: "63%", gap: 6 }}>
                    <Txt weight="bold" size={12}>
                      SAMPLE SCAN
                    </Txt>
                    <Txt weight="heavy" size={21}>
                      Compare two poha offers
                    </Txt>
                    <Txt size={14} weight="bold">
                      Try it now ↗
                    </Txt>
                  </View>
                </Tap>
              )}
              {inputs}
              <Txt color={t.muted} size={13}>
                Scans stay separate from saved meals and provider accounts.
                Closing this panel clears the result. Your original file stays
                on your device.
              </Txt>
            </>
          ) : (
            <>
              {tag(demo ? "SAMPLE IMAGE" : "UNVERIFIED SCAN")}
              {(scan.offers ?? [scan.banner]).map((offer, i) => (
                <View key={offer} style={{ gap: 4 }}>
                  <Txt size={12} weight="bold" color={t.primary}>
                    {(scan.offers?.length ?? 1) > 1
                      ? "Offer " + (i + 1) + " · "
                      : ""}
                    {scan.methods?.[i] === "local AI"
                      ? "Local AI + checked terms"
                      : extract
                        ? "Rules fallback"
                        : "Rules"}
                  </Txt>
                  <Txt weight="heavy" size={19}>
                    {offer}
                  </Txt>
                </View>
              ))}
              {(scan.offers?.length ?? 1) > 1 && (
                <Txt color={t.muted}>
                  Confirm all offers belong to the same outlet. One coupon per
                  basket.
                </Txt>
              )}
              {!confirmed ? (
                <>
                  {scan.uncertain && (
                    <Txt weight="bold">
                      Currency symbol unclear. Check every ₹ amount.
                    </Txt>
                  )}
                  {!!scan.items.length && (
                    <>
                      <Txt color={t.muted}>
                        Choose the dish to keep in each combination.
                      </Txt>
                      {scan.items.map((x, i) => (
                        <Option
                          key={i}
                          label={x.name + " · " + rupees(x.unitPaise)}
                          action={() => setMain(i)}
                          selected={main === i}
                        />
                      ))}
                    </>
                  )}
                  {!scan.items.length && <>{inputs}</>}
                  <Txt color={t.muted}>
                    Check the terms, prices and restaurant against the original.
                    Continue only if they match.
                  </Txt>
                  <Primary
                    label={
                      scan.items.length
                        ? "Confirm and compare"
                        : "Confirm offer only"
                    }
                    onPress={() =>
                      Date.now() < expires.current
                        ? setConfirmed(true)
                        : reset("Scan expired. Start again.")
                    }
                  />
                </>
              ) : (
                result && (
                  <>
                    <Txt color={t.muted}>
                      {scan.items.length
                        ? "If all listed items qualify, before fees"
                        : "Whole-rupee cart target for this offer"}
                    </Txt>
                    {result.plainPaise !== null &&
                      result.scenarios[0] &&
                      result.plainPaise <
                        result.scenarios[0].ifEligibleBeforeFeesPaise && (
                        <Txt weight="bold">
                          {scan.items[main].name} alone costs{" "}
                          {rupees(result.plainPaise)} before fees. That’s
                          cheaper than the best coupon basket.
                        </Txt>
                      )}
                    {result.scenarios.slice(0, 4).map((x, i) => (
                      <View
                        key={i}
                        style={{
                          padding: 15,
                          borderRadius: 16,
                          backgroundColor: i ? t.bg : t.bright,
                          gap: 6,
                        }}
                      >
                        {!i && (
                          <Txt weight="heavy" size={11}>
                            LOWEST FOOD PRICE WITH AN OFFER
                          </Txt>
                        )}
                        <Txt weight="bold">
                          {x.items
                            .map((k) => scan.items[Number(k)].name)
                            .join(" + ")}
                        </Txt>
                        {(scan.offers?.length ?? 1) > 1 && (
                          <Txt color={t.primary} size={13}>
                            {x.offer}
                          </Txt>
                        )}
                        <View style={between}>
                          <Txt color={t.muted}>
                            {rupees(x.foodPaise)} −{" "}
                            {rupees(x.hypotheticalDiscountPaise)} off
                          </Txt>
                          <Txt weight="heavy" size={23} color={t.primary}>
                            {rupees(x.ifEligibleBeforeFeesPaise)}
                          </Txt>
                        </View>
                      </View>
                    ))}
                    {!result.scenarios.length && !!scan.items.length && (
                      <Txt>
                        No qualifying combination found among the scanned items.
                      </Txt>
                    )}
                    {((scan.offers?.length ?? 1) === 1 ||
                      result.scenarios.length > 0) && (
                      <Txt weight="bold">
                        {rupees(result.target)} is the first whole-rupee
                        subtotal that earns the full discount for{" "}
                        {(scan.offers?.length ?? 1) > 1
                          ? "the top basket’s offer"
                          : "this offer"}
                        .
                      </Txt>
                    )}
                    <Txt color={t.muted}>
                      Up to three different items. Eligibility, fees, taxes and
                      final total still need checking in the original app. Your
                      cart is untouched.
                    </Txt>
                    {links}
                    {button("Review scan", () => setConfirmed(false))}
                  </>
                )
              )}
              {button("Clear scan", () => reset())}
            </>
          )}
        </>
      )}
    </View>
  );
}
