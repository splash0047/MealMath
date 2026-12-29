import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import ScanLine from "lucide-react-native/icons/scan-line";
import { appShare, live, capture, type Mode } from "../scan/capture";
import { openRestaurant } from "../scan/openRestaurant";
import type { Saved } from "../scan/outlet";
import { localExtractor } from "../scan/local";
import { compare, parseFrame, readOffers, type Reading } from "../scan/parse";
import { rupees } from "../pricing/menu";
import { Primary, Tap, Txt, useTheme, between, row, Option } from "./ui";

function report(stage: "reading" | "extracted" | "review" | "unreadable") {
  if (typeof window !== "undefined") {
    try {
      window.MealMathFrame?.progress?.(stage);
    } catch {
      /* Diagnostics are optional. */
    }
  }
}

const hints = {
  private:
    "This may contain personal or payment details. Keep personal details out of view.",
  restricted:
    "This screen includes extra restrictions. Check the terms in the restaurant app before comparing.",
  multiple:
    "Use up to four complete offers from one restaurant. Use only dish names and prices for the second.",
  unclear:
    "Couldn’t read one complete offer. Show the full banner with the percentage, cap and minimum or a flat discount.",
  menu: "Show the dish names and prices in the same restaurant.",
  size: "Try a smaller window.",
  surface:
    "Choose a single browser tab or window. Full displays are unsupported.",
  blank:
    "The shared screen was blank or protected. Sharing has stopped. Try again with a visible offer.",
  timeout:
    "No frame arrived in time. Open the offer first and share that app again.",
  stopped: "Sharing stopped before a readable frame arrived. Try again.",
  unavailable: "Screen capture could not start. Reopen MealMath and try again.",
  cancel: "Scan cancelled. Nothing was added.",
  ocr: "Couldn’t read this frame. Try a smaller, clearer image.",
};
export function Scan({
  save,
  link,
  forgetLink,
}: {
  save: (row: Saved) => boolean;
  link: string | null;
  forgetLink: () => void;
}) {
  const [stage, setStage] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const t = useTheme();
  const extract = localExtractor();
  const [analyzing, setAnalyzing] = useState(false);
  const [scan, setScan] = useState<Reading | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [main, setMain] = useState(0),
    [confirmed, setConfirmed] = useState(false);
  const current = useRef<AbortController | null>(null);
  const expires = useRef(0);
  function reset(msg = "") {
    forgetLink();
    current.current?.abort();
    current.current = null;
    setBusy(false);
    setAnalyzing(false);
    setMessage(msg);
    setConfirmed(false);
    setScan(null);
    setMain(0);
    setBookmarks([]);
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
    setBookmarks([]);
    setMessage("");
    try {
      setStage("Choose the app with the offer…");
      const text = await capture(mode, job.signal, (value) => {
        if (!job.signal.aborted) {
          setStage(value);
          if (value.startsWith("Sharing stopped")) report("reading");
        }
      });
      if (job.signal.aborted) return;
      report("extracted");
      setAnalyzing(!!extract && !scan);
      const result = scan
        ? parseFrame(text, true)
        : await readOffers(text, job.signal, extract);
      if (job.signal.aborted) return;
      if (typeof result === "string") {
        report("unreadable");
        setMessage(hints[result]);
        return;
      }
      if (!scan) expires.current = Date.now() + 120000;
      if (Date.now() >= expires.current) {
        reset("Scan expired. Start again.");
        return;
      }

      report("review");
      setScan(
        scan
          ? {
              ...scan,
              items: result.items,
              uncertain: scan.uncertain || result.uncertain,
            }
          : result,
      );
      setMain(0);
    } catch (e) {
      if (!job.signal.aborted) {
        const key =
          e instanceof Error
            ? e.name === "NotAllowedError"
              ? "cancel"
              : e.message
            : "ocr";
        if (key === "ocr" || !Object.hasOwn(hints, key)) report("unreadable");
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
  const share = (label: string) =>
    live() ? (
      <Primary
        label={label}
        onPress={() => read("share")}
        icon={<ScanLine size={20} color={t.bright} />}
      />
    ) : (
      <Txt color={t.muted}>
        Screen sharing is unavailable here. Use the Android app or a supported
        desktop browser.
      </Txt>
    );
  return (
    <View style={{ gap: 16 }}>
      {message !== "" && (
        <View
          style={{ backgroundColor: t.soft, padding: 16, borderRadius: 18 }}
        >
          <Txt accessibilityRole="alert" color={t.primary} weight="bold">
            {message}
          </Txt>
        </View>
      )}
      {busy ? (
        <View
          style={{
            gap: 18,
            backgroundColor: "white",
            borderRadius: 24,
            padding: 24,
            marginTop: 24,
          }}
        >
          <ActivityIndicator color={t.primary} />
          <Txt accessibilityLiveRegion="polite" weight="bold" size={18}>
            {analyzing ? "Checking the offer terms…" : stage}
          </Txt>
          {button("Cancel scan", () => reset())}
        </View>
      ) : !scan ? (
        <>
          <View style={{ gap: 12, paddingVertical: 10 }}>
            <Txt
              size={37}
              weight="heavy"
              style={{ lineHeight: 42, letterSpacing: -1.6 }}
            >
              Compare an offer
            </Txt>
            <Txt size={16} color={t.muted}>
              See which dishes cost less together at one restaurant.
            </Txt>
          </View>
          <View
            style={{
              gap: 17,
              backgroundColor: "white",
              borderRadius: 26,
              padding: 20,
            }}
          >
            {[
              "Open the offer in Swiggy or Zomato.",
              appShare()
                ? "Choose just that app when Android asks."
                : "Share just the restaurant tab or window.",
              "Keep the offer visible until sharing stops. Then return here.",
            ].map((v, i) => (
              <View key={i} style={[row, { gap: 13 }]}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: i === 1 ? t.bright : t.bg,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Txt weight="heavy">{i + 1}</Txt>
                </View>
                <Txt style={{ flex: 1 }}>{v}</Txt>
              </View>
            ))}
            {share("Scan offer")}
            <Txt color={t.muted} size={13}>
              One screen is read on this device. Keep payment and personal
              details out of view.
            </Txt>
          </View>
          {appShare() && !link && (
            <Txt size={13} color={t.muted}>
              To keep a restaurant link, share its full ordering URL to MealMath
              before scanning.
            </Txt>
          )}
        </>
      ) : (
        <>
          {tag("CHECK THE READING")}
          {(scan.offers ?? [scan.banner]).map((offer, i) => (
            <View key={offer} style={{ gap: 4 }}>
              {scan.methods?.[i] === "rules" && extract && (
                <Txt color={t.muted} size={13}>
                  Read with fallback rules
                </Txt>
              )}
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
              {!scan.items.length && (
                <>
                  <Txt>
                    Offer found. Show the menu from the same restaurant to
                    compare dishes.
                  </Txt>
                  {share("Scan menu")}
                </>
              )}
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
                      {rupees(result.plainPaise)} before fees. That’s cheaper
                      than the best coupon basket.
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
                    <Tap
                      accessibilityLabel={"Save combination " + (i + 1)}
                      onPress={() => {
                        if (
                          save({
                            name: x.items
                              .map((k) => scan.items[Number(k)].name)
                              .join(" + "),
                            terms: x.offer,
                            amount: x.ifEligibleBeforeFeesPaise,
                            at: Date.now(),
                            link,
                          })
                        ) {
                          setBookmarks((old) => [
                            ...old,
                            x.items.join(",") + ":" + x.offer,
                          ]);
                          setMessage("");
                        } else setMessage("Couldn’t save on this device.");
                      }}
                      style={{ paddingVertical: 10 }}
                    >
                      <Txt weight="bold">
                        {bookmarks.includes(x.items.join(",") + ":" + x.offer)
                          ? "Saved on this device"
                          : "Save combination"}
                      </Txt>
                    </Tap>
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
                    {rupees(result.target)} is the first whole-rupee subtotal
                    that earns the full discount for{" "}
                    {(scan.offers?.length ?? 1) > 1
                      ? "the top basket’s offer"
                      : "this offer"}
                    .
                  </Txt>
                )}
                <Txt color={t.muted}>
                  Up to three different items. Eligibility, fees, taxes and
                  final total still need checking in the original app. Your cart
                  is untouched.
                </Txt>
                {link && (
                  <Primary
                    label="Open shared restaurant"
                    onPress={() =>
                      openRestaurant(link).catch(() =>
                        setMessage("Couldn’t open this restaurant."),
                      )
                    }
                  />
                )}
                {button("Review scan", () => setConfirmed(false))}
              </>
            )
          )}
          {button("Clear scan", () => reset())}
        </>
      )}
    </View>
  );
}
