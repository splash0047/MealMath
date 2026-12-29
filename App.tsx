import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  View,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { DMSans_800ExtraBold } from "@expo-google-fonts/dm-sans/800ExtraBold";
import Heart from "lucide-react-native/icons/heart";
import MapPin from "lucide-react-native/icons/map-pin";
import ArrowUpRight from "lucide-react-native/icons/arrow-up-right";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import { openRestaurant } from "./src/scan/openRestaurant";
import { Scan } from "./src/components/Scan";
import {
  ProviderCheck,
  returnedFromLogin,
} from "./src/components/ProviderCheck";
import { Mark } from "./src/components/Art";
import {
  ThemeContext,
  Txt,
  Tap,
  Sheet,
  between,
  row,
} from "./src/components/ui";
import { themes } from "./src/theme";
import { rupees } from "./src/pricing/menu";
import {
  outletLink,
  outletName,
  restore,
  persist,
  type Saved,
} from "./src/scan/outlet";

declare global {
  interface Window {
    MealMathOutlet?: { take(): string };
  }
}

export default function App() {
  const [ready, err] = useFonts({
    regular: DMSans_400Regular,
    medium: DMSans_500Medium,
    bold: DMSans_700Bold,
    heavy: DMSans_800ExtraBold,
  });
  if (!ready && !err)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator color={themes[0].hero} />
      </View>
    );
  return (
    <SafeAreaProvider>
      <Discovery />
    </SafeAreaProvider>
  );
}
function Discovery() {
  const t = themes[0],
    { width } = useWindowDimensions();
  const [panel, setPanel] = useState<"nearby" | "saved" | null>(() =>
    returnedFromLogin() ? "nearby" : null,
  );
  const [saved, setSaved] = useState(restore);
  const [nearby, setNearby] = useState(returnedFromLogin);
  const [link, setLink] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const receive = () => {
      const raw = window.MealMathOutlet?.take();
      if (!raw) return;
      const url = outletLink(raw);
      setLink(url);
      setPanel(null);
      setRevision((x) => x + 1);
      setNotice(
        url
          ? ""
          : "This link doesn’t identify a restaurant. Share its full ordering link.",
      );
    };
    receive();
    window.addEventListener("mealmath-outlet", receive);
    return () => window.removeEventListener("mealmath-outlet", receive);
  }, []);
  useEffect(() => {
    if (
      typeof location === "undefined" ||
      location.hostname !== "localhost" ||
      location.protocol !== "http:"
    )
      return;
    const a = new AbortController();
    fetch("/api/session", { cache: "no-store", signal: a.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!a.signal.aborted)
          setNearby(s?.enabled === true && s.provider === "Swiggy");
      })
      .catch(() => {});
    return () => a.abort();
  }, []);
  function update(list: Saved[]) {
    if (!persist(list)) return false;
    setSaved(list);
    return true;
  }
  function save(item: Saved) {
    return update(
      [
        item,
        ...saved.filter(
          (x) =>
            x.name !== item.name ||
            x.link !== item.link ||
            x.terms !== item.terms,
        ),
      ].slice(0, 30),
    );
  }
  const [storageError, setStorageError] = useState(false);
  return (
    <ThemeContext.Provider value={t}>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <StatusBar barStyle="dark-content" />
        <View
          pointerEvents="none"
          style={{ position: "absolute", width: "100%", height: 520 }}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="sun" cx="94%" cy="0%" rx="94%" ry="62%">
                <Stop offset="0" stopColor={t.accent} stopOpacity={0.5} />
                <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#sun)" />
          </Svg>
        </View>
        <ScrollView
          contentContainerStyle={{ alignItems: "center", paddingBottom: 48 }}
        >
          <View
            style={{
              width: Math.min(520, width - 36),
              gap: 18,
              paddingTop: 18,
            }}
          >
            <View style={between}>
              <View style={[row, { gap: 8 }]}>
                <Mark t={t} />
                <Txt size={22} weight="heavy">
                  MealMath
                </Txt>
              </View>
              <Tap
                accessibilityLabel="Saved"
                onPress={() => setPanel("saved")}
                style={[
                  row,
                  {
                    gap: 6,
                    minHeight: 44,
                    paddingHorizontal: 14,
                    borderRadius: 22,
                    backgroundColor: "white",
                  },
                ]}
              >
                <Heart color={t.ink} size={17} />
                <Txt weight="bold" size={14}>
                  Saved{saved.length ? " · " + saved.length : ""}
                </Txt>
              </Tap>
            </View>
            {nearby && (
              <Tap
                accessibilityLabel="Nearby on Swiggy"
                onPress={() => setPanel("nearby")}
                style={[
                  row,
                  {
                    padding: 16,
                    backgroundColor: "white",
                    borderRadius: 20,
                    gap: 10,
                  },
                ]}
              >
                <MapPin size={20} color={t.primary} />
                <View style={{ flex: 1 }}>
                  <Txt weight="bold">Nearby on Swiggy</Txt>
                  <Txt size={13} color={t.muted}>
                    Choose a saved delivery address
                  </Txt>
                </View>
                <ArrowUpRight size={20} color={t.ink} />
              </Tap>
            )}
            {notice !== "" && <Txt accessibilityRole="alert">{notice}</Txt>}
            {link && (
              <View
                style={{
                  gap: 6,
                  padding: 15,
                  borderRadius: 16,
                  backgroundColor: "white",
                }}
              >
                <Txt weight="bold">{outletName(link)}</Txt>
                <Txt size={13}>
                  Only scan this restaurant. Check that the name matches before
                  saving.
                </Txt>
                <Tap
                  accessibilityLabel="Remove link"
                  onPress={() => {
                    setLink(null);
                    setRevision((x) => x + 1);
                  }}
                  style={{ paddingVertical: 9 }}
                >
                  <Txt color={t.primary}>Remove link</Txt>
                </Tap>
              </View>
            )}
            <Scan
              key={revision}
              save={save}
              link={link}
              forgetLink={() => setLink(null)}
            />
          </View>
        </ScrollView>
        {panel && (
          <Sheet
            title={panel === "saved" ? "Saved combinations" : "Nearby offers"}
            close={() => setPanel(null)}
          >
            {panel === "nearby" ? (
              <ProviderCheck initialQuery="" foodLimit={1000000} veg={false} />
            ) : (
              <>
                {!saved.length && (
                  <Txt>
                    Save a combination after comparing it. Your saved meals will
                    appear here.
                  </Txt>
                )}
                {storageError && (
                  <Txt accessibilityRole="alert">
                    Couldn’t update saved meals on this device.
                  </Txt>
                )}
                {saved.map((x, i) => (
                  <View
                    key={x.at + "-" + i}
                    style={{
                      backgroundColor: t.bg,
                      borderRadius: 16,
                      padding: 15,
                      gap: 6,
                    }}
                  >
                    <Txt weight="heavy" size={18}>
                      {x.name}
                    </Txt>
                    <Txt>{x.terms}</Txt>
                    <Txt weight="bold">{rupees(x.amount)} before fees</Txt>
                    <Txt size={13} color={t.muted}>
                      Saved {new Date(x.at).toLocaleDateString("en-IN")} ·
                      Recheck this offer
                    </Txt>
                    {x.link && (
                      <Tap
                        onPress={() =>
                          openRestaurant(x.link!).catch(() =>
                            setNotice("Couldn’t open the restaurant."),
                          )
                        }
                        style={{ paddingVertical: 10 }}
                      >
                        <Txt color={t.primary}>{outletName(x.link)} ↗</Txt>
                      </Tap>
                    )}
                    <Tap
                      onPress={() =>
                        setStorageError(
                          !update(saved.filter((_, j) => j !== i)),
                        )
                      }
                      style={{ paddingVertical: 10 }}
                    >
                      <Txt weight="bold">Remove</Txt>
                    </Tap>
                  </View>
                ))}
              </>
            )}
          </Sheet>
        )}
      </SafeAreaView>
    </ThemeContext.Provider>
  );
}
