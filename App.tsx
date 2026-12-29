import { useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  ScrollView,
  View,
  TextInput,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { DMSans_800ExtraBold } from "@expo-google-fonts/dm-sans/800ExtraBold";
import ArrowDownUp from "lucide-react-native/icons/arrow-down-up";
import ChevronDown from "lucide-react-native/icons/chevron-down";

import { Scan } from "./src/components/Scan";
import { available as canScan } from "./src/scan/capture";
import House from "lucide-react-native/icons/house";
import Ticket from "lucide-react-native/icons/ticket-percent";
import Sparkles from "lucide-react-native/icons/sparkles";
import { localExtractor } from "./src/scan/local";
import Svg, { Defs, Rect, RadialGradient, Stop } from "react-native-svg";
import Heart from "lucide-react-native/icons/heart";
import MapPin from "lucide-react-native/icons/map-pin";
import Palette from "lucide-react-native/icons/palette";
import Pencil from "lucide-react-native/icons/pencil";
import Search from "lucide-react-native/icons/search";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import UserRound from "lucide-react-native/icons/user-round";
import X from "lucide-react-native/icons/x";
import Utensils from "lucide-react-native/icons/utensils";
import {
  ProviderCheck,
  returnedFromLogin,
} from "./src/components/ProviderCheck";
import { Mark } from "./src/components/Art";
import {
  ThemeContext,
  Txt,
  Tap,
  Option,
  Sheet,
  Primary,
  between,
  row,
} from "./src/components/ui";
import { Card, Receipt } from "./src/components/Deal";
import { Budget, Refine } from "./src/components/Controls";
import { themes } from "./src/theme";
import {
  bookmarkKey,
  defaults,
  discover,
  rupees,
  type Filters,
  type Source,
  type Settings,
  type Result,
} from "./src/pricing/menu";

const titles = {
  pilot: "Provider access",
  scan: "Scan an offer",
  theme: "Colour theme",
  budget: "Your meal budget",
  filters: "Filters",
  account: "Demo account",
  area: "Delivery area",
  basket: "Basket details",
  sort: "Sort meals",
};
type Panel = keyof typeof titles;
const nav = [
  ["Explore", House],
  ["Saved", Heart],
  ["Offers", Ticket],
  ["Account", UserRound],
] as const;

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
  const [theme, setTheme] = useState(0),
    t = themes[theme];
  const [ctx, setContext] = useState<Settings>({
    account: "A",
    area: "Baner",
    source: "Swiggy",
  });
  const [budget, setBudget] = useState(8000);
  const [filters, setFilters] = useState<Filters>(defaults);
  const [query, setQuery] = useState("");
  const [fastest, setFastest] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [savedTab, setSavedTab] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(() =>
    returnedFromLogin() ? "pilot" : null,
  );
  const [selection, setSelection] = useState<Result | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { width, fontScale } = useWindowDimensions();
  const small = width < 365 || fontScale > 1.16;
  const desktop = width >= 900;
  const gutter = desktop ? 38 : width >= 640 ? 28 : small ? 13 : 18;
  const usable = Math.min(1110, width - 2 * gutter);
  const columns = usable >= 880 ? 3 : usable >= 570 ? 2 : 1;
  const gap = columns === 1 ? 13 : 20;
  const cardWidth = Math.floor((usable - gap * (columns - 1)) / columns);
  const results = discover(
    ctx,
    budget,
    filters,
    query,
    fastest,
    savedTab ? saved : undefined,
  );
  const groups = [
    {
      label: "Within budget",
      items: results.filter((r) => r.best.withinBudget),
    },
    {
      label: "Over budget",
      items: results.filter((r) => r.best.withinBudget === false),
    },
    {
      label: "Check in app",
      items: results.filter((r) => r.best.totalPaise === null),
    },
  ].filter((g) => g.items.length > 0);
  const filterCount = (Object.keys(defaults) as (keyof Filters)[]).filter(
    (k) => filters[k] !== defaults[k],
  ).length;
  function close() {
    setPanel(null);
    setSelection(null);
  }
  function update(patch: Partial<Settings>) {
    close();
    setContext({ ...ctx, ...patch });
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function reset() {
    setFilters(defaults);
    setQuery("");
    setSavedTab(false);
  }
  const navigation = (
    <View
      style={[
        row,
        {
          justifyContent: "space-around",
          gap: desktop ? 4 : 0,
          backgroundColor: t.hero,
          borderRadius: 44,
          padding: 6,
          width: desktop ? 420 : Math.min(usable, 342),
        },
      ]}
    >
      {nav.map(([label, Icon]) => {
        const active = label === (savedTab ? "Saved" : "Explore");
        const color = active ? "#231F18" : "#FFFFFF";
        return (
          <Tap
            key={label}
            accessibilityLabel={
              label === "Account"
                ? "Account " + ctx.account
                : label === "Offers"
                  ? "Provider access"
                  : label
            }
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (label === "Account") setPanel("account");
              else if (label === "Offers") setPanel("pilot");
              else {
                setSavedTab(label === "Saved");
                scroll.current?.scrollTo({ y: 0, animated: false });
              }
            }}
            style={[
              row,
              {
                borderRadius: 36,
                minHeight: 48,
                justifyContent: "center",
                gap: 6,
                flex: active && !desktop ? 1.75 : 1,
                backgroundColor: active ? t.accent : "transparent",
              },
            ]}
          >
            <Icon size={20} strokeWidth={2.1} color={color} />
            {(desktop || active) && (
              <Txt size={13} weight="bold" color={color}>
                {label}
              </Txt>
            )}
          </Tap>
        );
      })}
    </View>
  );
  const search = (
    <View style={[row, { gap: 10 }]}>
      <View
        style={[
          row,
          {
            flex: 1,
            gap: 9,
            paddingHorizontal: 13,
            minHeight: 50,
            backgroundColor: "white",
            borderWidth: 1,
            borderColor: t.line,
            borderRadius: 19,
          },
        ]}
      >
        <Search size={20} color={t.muted} />
        <TextInput
          accessibilityLabel="Search meals"
          placeholder={small ? "Search meals" : "Search food or restaurants"}
          value={query}
          onChangeText={setQuery}
          placeholderTextColor={t.muted}
          autoCapitalize="none"
          returnKeyType="search"
          style={{
            flex: 1,
            paddingVertical: 10,
            fontFamily: "medium",
            color: t.ink,
            fontSize: 14.5,
          }}
        />
        {query.length > 0 && (
          <Tap
            accessibilityLabel="Clear search"
            onPress={() => setQuery("")}
            hitSlop={12}
          >
            <X size={18} color={t.muted} />
          </Tap>
        )}
      </View>
      <Tap
        accessibilityLabel="Filters"
        onPress={() => setPanel("filters")}
        style={[
          row,
          {
            borderRadius: 19,
            paddingHorizontal: 15,
            gap: 8,
            backgroundColor: "white",
            height: 50,
          },
        ]}
      >
        <SlidersHorizontal size={20} color={t.hero} />
        {desktop && (
          <Txt weight="bold" color={t.hero}>
            Filters
          </Txt>
        )}
        {filterCount > 0 && <Txt color={t.hero}>{filterCount}</Txt>}
      </Tap>
    </View>
  );
  return (
    <ThemeContext.Provider value={t}>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <StatusBar barStyle="dark-content" />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: "100%",
            height: 630,
          }}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="sun" cx="87%" cy="0%" rx="98%" ry="63%">
                <Stop offset="0" stopColor={t.accent} stopOpacity={0.53} />
                <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="leaf" cx="0%" cy="60%" rx="80%" ry="39%">
                <Stop offset="0" stopColor={t.bright} stopOpacity={0.42} />
                <Stop offset="1" stopColor={t.bright} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#sun)" />
            <Rect width="100%" height="100%" fill="url(#leaf)" />
          </Svg>
        </View>
        <View
          style={[
            between,
            {
              width: usable,
              alignSelf: "center",
              minHeight: desktop ? 88 : 67,
              gap: 5,
            },
          ]}
        >
          <View style={[row, { gap: 7 }]}>
            <Mark t={t} />
            <Txt
              weight="heavy"
              size={small ? 18 : 22}
              style={{ letterSpacing: -0.85 }}
            >
              MealMath
            </Txt>
            {!small && (
              <View
                style={{
                  backgroundColor: t.soft,
                  borderRadius: 6,
                  paddingHorizontal: 6,
                  paddingVertical: 4,
                }}
              >
                <Txt color={t.primary} size={10.5} weight="bold">
                  DEMO
                </Txt>
              </View>
            )}
          </View>
          {desktop && navigation}
          <View style={[row, { gap: desktop ? 18 : 6 }]}>
            <Tap
              accessibilityLabel={"Delivery area " + ctx.area}
              onPress={() => setPanel("area")}
              style={[row, { gap: 4, minHeight: 44 }]}
            >
              <MapPin color={t.primary} size={17} />
              <Txt size={14} weight="bold">
                {ctx.area}
                {desktop ? ", Pune" : ""}
              </Txt>
              <ChevronDown size={15} color={t.muted} />
            </Tap>
            <Tap
              accessibilityLabel="Change colour theme"
              onPress={() => setPanel("theme")}
              style={{
                backgroundColor: "white",
                borderColor: t.line,
                borderWidth: 1,
                padding: 10,
                borderRadius: 16,
              }}
            >
              <Palette size={21} color={t.ink} />
            </Tap>
          </View>
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ alignItems: "center", paddingBottom: 112 }}
        >
          <View style={{ width: usable }}>
            <View
              style={{
                flexDirection: desktop ? "row" : "column",
                gap: desktop ? 26 : 15,
                marginTop: 10,
                alignItems: desktop ? "center" : "stretch",
              }}
            >
              <Tap
                accessibilityLabel={"Change budget " + rupees(budget)}
                onPress={() => setPanel("budget")}
                style={{ alignSelf: "flex-start" }}
              >
                <Txt
                  size={desktop ? 42 : small ? 32 : 37}
                  weight="bold"
                  style={{
                    letterSpacing: -1.7,
                    lineHeight: desktop ? 50 : small ? 36 : 41,
                  }}
                >
                  What’s good
                </Txt>
                <View style={[row, { gap: 10 }]}>
                  <Txt
                    size={desktop ? 42 : small ? 32 : 37}
                    weight="bold"
                    style={{
                      letterSpacing: -1.7,
                      lineHeight: desktop ? 50 : small ? 36 : 41,
                    }}
                  >
                    <Txt
                      weight="bold"
                      size={desktop ? 42 : small ? 32 : 37}
                      color={theme === 0 ? "#CF4B20" : t.primary}
                      style={{ letterSpacing: -1.7 }}
                    >
                      under {rupees(budget)}
                    </Txt>
                    ?
                  </Txt>
                  <View
                    style={{
                      padding: 7,
                      borderRadius: 20,
                      backgroundColor: "#FFFFFFC9",
                    }}
                  >
                    <Pencil size={15} color={t.ink} />
                  </View>
                </View>
              </Tap>
              <View style={{ flex: desktop ? 1 : undefined }}>{search}</View>
              {canScan() && (
                <View style={[between, { gap: 8, marginVertical: 3 }]}>
                  <View style={{ gap: 3, flex: desktop ? undefined : 1 }}>
                    <Txt weight="bold" size={small ? 16 : 18}>
                      {localExtractor() ? "AI offer scanner" : "Offer scanner"}
                    </Txt>
                    <Txt color={t.muted} size={small ? 12 : 13}>
                      Find the best combination
                    </Txt>
                  </View>
                  <Tap
                    accessibilityLabel="Scan offer"
                    onPress={() => setPanel("scan")}
                    style={[
                      row,
                      {
                        minHeight: 46,
                        gap: 7,
                        paddingHorizontal: small ? 13 : 17,
                        borderRadius: 18,
                        backgroundColor: t.hero,
                      },
                    ]}
                  >
                    <Sparkles size={17} color={t.bright} />
                    <Txt weight="bold" size={14} color="white">
                      Scan offer
                    </Txt>
                  </Tap>
                </View>
              )}
            </View>
            <View style={[row, { gap: 8, marginTop: 16 }]}>
              {(["Swiggy", "Zomato"] as Source[]).map((source) => {
                const active = ctx.source === source;
                return (
                  <Tap
                    key={source}
                    accessibilityState={{ selected: active }}
                    onPress={() => update({ source })}
                    style={[
                      row,
                      {
                        backgroundColor: active ? t.hero : "white",
                        gap: 7,
                        paddingHorizontal: small ? 12 : 17,
                        borderRadius: 17,
                        minHeight: 44,
                      },
                    ]}
                  >
                    <View
                      style={{
                        height: 8,
                        width: 8,
                        borderRadius: 5,
                        backgroundColor:
                          source === "Swiggy" ? "#FF812D" : "#EF4760",
                      }}
                    />
                    <Txt
                      weight="bold"
                      size={14}
                      color={active ? "white" : t.ink}
                    >
                      {source}
                    </Txt>
                  </Tap>
                );
              })}
              <Tap
                accessibilityLabel="Vegetarian only"
                accessibilityState={{ selected: filters.veg }}
                onPress={() => setFilters({ ...filters, veg: !filters.veg })}
                style={[
                  row,
                  {
                    backgroundColor: filters.veg ? "#245534" : "white",
                    gap: 7,
                    paddingHorizontal: small ? 11 : 15,
                    borderRadius: 17,
                    minHeight: 44,
                  },
                ]}
              >
                <View
                  style={{
                    padding: 2,
                    borderRadius: 3,
                    borderWidth: 1,
                    borderColor: filters.veg ? "white" : "#398343",
                  }}
                >
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 5,
                      backgroundColor: filters.veg ? "white" : "#398343",
                    }}
                  />
                </View>
                <Txt
                  size={14}
                  weight="bold"
                  color={filters.veg ? "white" : t.ink}
                >
                  Veg
                </Txt>
              </Tap>
            </View>
            {savedTab && (
              <Txt weight="heavy" size={24} style={{ marginTop: 22 }}>
                Saved meals
              </Txt>
            )}
            {groups.map(({ label, items }, i) => (
              <View
                key={label}
                style={{ marginTop: desktop ? 19 : 12, gap: 9 }}
              >
                <View style={between}>
                  <View style={[row, { gap: 8, flexShrink: 1, minHeight: 44 }]}>
                    <Txt
                      accessibilityRole="header"
                      weight="heavy"
                      size={desktop ? 24 : 20}
                    >
                      {label}
                    </Txt>
                    <View
                      style={{
                        backgroundColor: t.soft,
                        paddingVertical: 3,
                        paddingHorizontal: 8,
                        borderRadius: 12,
                      }}
                    >
                      <Txt weight="bold" size={13} color={t.primary}>
                        {items.length}
                      </Txt>
                    </View>
                  </View>
                  {i === 0 && (
                    <Tap
                      accessibilityLabel="Sort meals"
                      style={[row, { gap: 6, minHeight: 44 }]}
                      onPress={() => setPanel("sort")}
                    >
                      <ArrowDownUp size={15} color={t.muted} />
                      <Txt weight="bold" size={13} color={t.muted}>
                        {fastest ? "Fastest" : "Lowest price"}
                      </Txt>
                    </Tap>
                  )}
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
                  {items.map((d, index) => {
                    const key = bookmarkKey(ctx, d, d.best);
                    const liked = saved.includes(key);
                    return (
                      <Card
                        key={key}
                        featured={columns === 1 && index === 0 && i === 0}
                        deal={d}
                        wide={columns > 1}
                        small={small}
                        saved={liked}
                        cardWidth={cardWidth}
                        open={() => {
                          setSelection(d);
                          setPanel("basket");
                        }}
                        save={() =>
                          setSaved((old) =>
                            liked
                              ? old.filter((k) => k !== key)
                              : [...old, key],
                          )
                        }
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            {!results.length && (
              <View
                style={{ alignItems: "center", gap: 14, paddingVertical: 38 }}
              >
                <Utensils size={38} color={t.primary} />
                <Txt weight="bold" size={20}>
                  {savedTab ? "No saved matches here" : "No matching meals"}
                </Txt>
                <Txt color={t.muted} style={{ textAlign: "center" }}>
                  {savedTab
                    ? "Saved meals are specific to this demo account, area and provider."
                    : "Try another dish or reset your current filters."}
                </Txt>
                <Primary
                  label={
                    savedTab ? "Explore all meals" : "Clear search and filters"
                  }
                  onPress={reset}
                />
              </View>
            )}
            <Txt
              color={t.muted}
              size={12.5}
              style={{ textAlign: "center", marginTop: 26 }}
            >
              Demo · 7 sample outlets · Prices are estimates
            </Txt>
          </View>
        </ScrollView>
        {!desktop && (
          <View
            style={{
              position: "absolute",
              bottom: 16,
              alignSelf: "center",
              borderRadius: 44,
              boxShadow: "0px 6px 16px rgba(36, 27, 14, 0.22)",
            }}
          >
            {navigation}
          </View>
        )}
        {panel && (
          <Sheet title={titles[panel]} close={close}>
            {panel === "scan" && <Scan />}
            {panel === "pilot" && (
              <ProviderCheck
                initialQuery={query}
                foodLimit={filters.foodLimit}
                veg={filters.veg}
                sample={() => {
                  const example = discover(ctx, budget, defaults, "poha")[0];
                  if (example) {
                    setSelection(example);
                    setPanel("basket");
                  }
                }}
              />
            )}
            {panel === "theme" && (
              <>
                <Txt color={t.muted}>Choose a colour palette for MealMath.</Txt>
                {themes.map((p, i) => (
                  <Option
                    key={p.name}
                    label={p.name}
                    selected={i === theme}
                    action={() => {
                      setTheme(i);
                      close();
                    }}
                    icon={
                      <View style={row}>
                        {[p.hero, p.bright, p.soft].map((v) => (
                          <View
                            key={v}
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: v,
                              borderColor: "white",
                              borderWidth: 1,
                              marginRight: -3,
                            }}
                          />
                        ))}
                      </View>
                    }
                  />
                ))}
              </>
            )}
            {panel === "area" && (
              <>
                <Txt color={t.muted}>
                  Choose a sample delivery area in Pune.
                </Txt>
                {(["Baner", "Aundh"] as const).map((area) => (
                  <Option
                    key={area}
                    selected={ctx.area === area}
                    action={() => update({ area })}
                    label={area + ", Pune"}
                    subtitle={
                      area === "Aundh"
                        ? "₹8 more in delivery charges"
                        : "Standard demo charges"
                    }
                  />
                ))}
              </>
            )}
            {panel === "account" && (
              <>
                <Txt color={t.muted}>
                  Switch sample accounts to compare coupons and delivery fees.
                  These sample accounts are separate from provider access.
                </Txt>
                <Option
                  selected={ctx.account === "A"}
                  label="Account A"
                  subtitle="Member · lower delivery fees"
                  action={() => update({ account: "A" })}
                />
                <Option
                  selected={ctx.account === "B"}
                  label="Account B"
                  subtitle="Standard · different offers and fees"
                  action={() => update({ account: "B" })}
                />
                <Txt color={t.muted} size={13}>
                  Saved meals and appearance preferences last for this session.
                </Txt>
              </>
            )}
            {panel === "budget" && (
              <Budget
                value={budget}
                save={(n) => {
                  setBudget(n);
                  close();
                }}
              />
            )}
            {panel === "filters" && (
              <Refine
                value={filters}
                save={(f) => {
                  setFilters(f);
                  close();
                }}
              />
            )}
            {panel === "sort" &&
              [false, true].map((f) => (
                <Option
                  key={String(f)}
                  label={f ? "Fastest delivery" : "Lowest price"}
                  selected={fastest === f}
                  action={() => {
                    setFastest(f);
                    close();
                  }}
                />
              ))}
            {panel === "basket" && selection && (
              <Receipt deal={selection} source={ctx.source} budget={budget} />
            )}
          </Sheet>
        )}
      </SafeAreaView>
    </ThemeContext.Provider>
  );
}
