import { useState } from "react";
import { View, Image, Linking, StyleSheet } from "react-native";
import BadgePercent from "lucide-react-native/icons/badge-percent";
import ArrowUpRight from "lucide-react-native/icons/arrow-up-right";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Clock3 from "lucide-react-native/icons/clock-3";
import Heart from "lucide-react-native/icons/heart";
import Info from "lucide-react-native/icons/info";
import { Txt, Tap, Primary, Option, useTheme, row, between } from "./ui";
import {
  describe,
  offerText,
  rupees,
  type Result,
  type Source,
} from "../pricing/menu";

const photos = {
  poha: require("../../assets/poha.jpg"),
  rajma: require("../../assets/rajma.jpg"),
  paratha: require("../../assets/paratha.jpg"),
  thali: require("../../assets/thali.jpg"),
  roll: require("../../assets/roll.jpg"),
  biryani: require("../../assets/biryani.jpg"),
  noodles: require("../../assets/noodles.jpg"),
};
function Offer({ deal }: { deal: Result }) {
  const t = useTheme();
  return (
    <View
      style={[
        row,
        {
          gap: 5,
          alignSelf: "flex-start",
          paddingHorizontal: 7,
          paddingVertical: 4,
          borderRadius: 7,
          backgroundColor: t.soft,
        },
      ]}
    >
      <BadgePercent size={15} strokeWidth={2.4} color={t.primary} />
      <Txt
        color={t.primary}
        weight="bold"
        size={12.5}
        style={{ flexShrink: 1 }}
      >
        {offerText(deal.rule)}
      </Txt>
    </View>
  );
}
export function Card({
  deal,
  featured,
  wide,
  saved,
  save,
  open,
  cardWidth,
  small,
}: {
  deal: Result;
  featured: boolean;
  wide: boolean;
  saved: boolean;
  save: () => void;
  open: () => void;
  cardWidth: number;
  small: boolean;
}) {
  const t = useTheme(),
    c = deal.best;
  const title = describe(c.products);
  const total = c.totalPaise === null ? "Check in app" : rupees(c.totalPaise);
  if (featured) {
    const diameter = Math.min(239, cardWidth * 0.62);
    const rate = deal.rule?.rateBps;
    return (
      <View
        style={{
          width: cardWidth,
          borderRadius: 28,
          overflow: "hidden",
          backgroundColor: t.bright,
        }}
      >
        <Tap
          onPress={open}
          accessibilityLabel={
            title +
            ", " +
            deal.outlet +
            ", " +
            (c.totalPaise === null ? total : "estimated " + total) +
            ". View basket"
          }
          style={{ padding: 10 }}
        >
          <View
            style={{
              position: "absolute",
              width: diameter + 25,
              height: diameter + 25,
              borderRadius: 200,
              top: -8,
              right: -13,
              backgroundColor: "#FFFFFF51",
            }}
          />
          <Image
            source={photos[deal.id]}
            resizeMode="cover"
            style={{
              position: "absolute",
              height: diameter,
              width: diameter,
              top: 6,
              right: 0,
              borderRadius: 180,
              boxShadow: "0px 6px 13px rgba(47,31,8,0.23)",
            }}
          />
          <View
            style={{
              paddingTop: 12,
              paddingLeft: small ? 5 : 10,
              minHeight: Math.max(134, diameter * 0.7),
              alignItems: "flex-start",
              gap: 7,
            }}
          >
            <View
              style={[
                row,
                {
                  gap: 5,
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 12,
                  backgroundColor: "#FFFFFFC7",
                },
              ]}
            >
              <BadgePercent size={15} color={t.ink} />
              <Txt size={11.5} weight="heavy">
                Top pick
              </Txt>
            </View>
            {rate ? (
              <View>
                <Txt
                  weight="heavy"
                  size={small ? 32 : 39}
                  style={{ letterSpacing: -1.7 }}
                >
                  {rate / 100}%
                </Txt>
                <Txt weight="bold" size={small ? 12 : 14}>
                  off up to {rupees(deal.rule!.capPaise!)}
                </Txt>
              </View>
            ) : (
              <Txt size={18} weight="heavy" style={{ width: cardWidth * 0.34 }}>
                {offerText(deal.rule)}
              </Txt>
            )}
          </View>
          <View
            style={[
              between,
              {
                paddingHorizontal: small ? 11 : 15,
                paddingVertical: 13,
                borderRadius: 20,
                backgroundColor: "#FFFFF6F5",
                gap: 8,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 5 }}>
              <Txt weight="heavy" size={small ? 15 : 17}>
                {title}
              </Txt>
              <Txt size={12.5} color={t.muted}>
                {deal.outlet} · {deal.minutes} min
              </Txt>
            </View>
            <View style={{ alignItems: "flex-end", maxWidth: "42%" }}>
              <Txt
                size={c.totalPaise === null ? 14 : small ? 20 : 23}
                weight="heavy"
              >
                {total}
              </Txt>
              {c.totalPaise !== null && (
                <Txt color={t.muted} size={11.5}>
                  est. with fees
                </Txt>
              )}
            </View>
          </View>
        </Tap>
        <Tap
          onPress={save}
          accessibilityLabel={(saved ? "Unsave " : "Save ") + title}
          accessibilityState={{ selected: saved }}
          style={{
            position: "absolute",
            right: 13,
            top: 13,
            borderRadius: 30,
            backgroundColor: "#FFFFFFF7",
            padding: 12,
          }}
        >
          <Heart
            size={20}
            color={saved ? t.primary : t.ink}
            fill={saved ? t.primary : "transparent"}
          />
        </Tap>
      </View>
    );
  }
  return (
    <View
      style={{
        width: cardWidth,
        backgroundColor: "white",
        borderColor: t.line,
        borderWidth: 1,
        borderRadius: 21,
      }}
    >
      <Tap
        onPress={open}
        accessibilityLabel={
          title +
          ", " +
          deal.outlet +
          ", " +
          (c.totalPaise === null ? total : "estimated " + total) +
          ". View basket"
        }
        style={{
          flexDirection: wide ? "column" : "row",
          flexGrow: 1,
          padding: wide ? 0 : 11,
          gap: wide ? 0 : 13,
        }}
      >
        <View
          style={{
            overflow: "hidden",
            backgroundColor: t.soft,
            width: wide ? "100%" : small ? 88 : 113,
            height: wide ? 180 : undefined,
            minHeight: wide ? 0 : 122,
            borderTopLeftRadius: wide ? 20 : 14,
            borderTopRightRadius: wide ? 20 : 14,
            borderBottomLeftRadius: wide ? 0 : 14,
            borderBottomRightRadius: wide ? 0 : 14,
          }}
        >
          <Image
            accessibilityIgnoresInvertColors
            source={photos[deal.id]}
            resizeMode="cover"
            style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
          />
        </View>
        <View
          style={{
            flex: 1,
            padding: wide ? 17 : 0,
            gap: 7,
            justifyContent: "space-between",
          }}
        >
          <View style={{ gap: 3 }}>
            <Txt
              size={wide ? 20 : small ? 15.5 : 17.5}
              weight="heavy"
              style={{ letterSpacing: -0.45 }}
            >
              {title}
            </Txt>
            <View style={[row, { flexWrap: "wrap", columnGap: 5, rowGap: 1 }]}>
              <Txt size={13} color={t.muted}>
                {deal.outlet}
              </Txt>
              <View style={[row, { gap: 4 }]}>
                <Txt color={t.muted} size={12}>
                  ·
                </Txt>
                <Clock3 size={12} color={t.muted} />
                <Txt color={t.muted} size={12.5}>
                  {deal.minutes} min
                </Txt>
              </View>
            </View>
          </View>
          <Offer deal={deal} />
          <View style={between}>
            <View style={[row, { gap: 5, flexWrap: "wrap", flex: 1 }]}>
              <Txt size={c.totalPaise === null ? 16 : 22} weight="heavy">
                {total}
              </Txt>
              {c.totalPaise !== null && (
                <Txt color={t.muted} size={12.5}>
                  est.
                </Txt>
              )}
            </View>
            <View
              style={{ borderRadius: 16, padding: 5, backgroundColor: t.soft }}
            >
              <ChevronRight color={t.primary} size={17} strokeWidth={2.6} />
            </View>
          </View>
        </View>
      </Tap>
      <Tap
        onPress={save}
        accessibilityLabel={(saved ? "Unsave " : "Save ") + title}
        accessibilityState={{ selected: saved }}
        hitSlop={6}
        style={{
          position: "absolute",
          top: wide ? 12 : 18,
          ...(wide ? { right: 12 } : { left: 18 }),
          backgroundColor: "#fffffff2",
          padding: 8,
          borderRadius: 24,
        }}
      >
        <Heart
          size={18}
          fill={saved ? t.primary : "transparent"}
          color={saved ? t.primary : t.ink}
        />
      </Tap>
    </View>
  );
}
function Amount({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={[between, { gap: 10 }]}>
      <Txt
        size={bold ? 18 : 14}
        weight={bold ? "heavy" : "medium"}
        color={bold ? t.ink : t.muted}
        style={{ flex: 1 }}
      >
        {label}
      </Txt>
      <Txt weight={bold ? "heavy" : "bold"} size={bold ? 19 : 14}>
        {value}
      </Txt>
    </View>
  );
}
export function Receipt({
  deal,
  source,
  budget,
}: {
  deal: Result;
  source: Source;
  budget: number;
}) {
  const [choice, setChoice] = useState(0),
    [failed, setFailed] = useState(false);
  const t = useTheme(),
    c = deal.choices[choice],
    fees = deal.fees,
    rule = deal.rule;
  const before = (x: Result["best"]) => x.food - (x.discountPaise ?? 0);
  const difference = before(c) - before(deal.choices[0]);
  const home =
    source === "Swiggy" ? "https://www.swiggy.com/" : "https://www.zomato.com/";
  return (
    <>
      <View
        style={{
          backgroundColor: t.bright,
          borderRadius: 24,
          overflow: "hidden",
        }}
      >
        <Image
          source={photos[deal.id]}
          resizeMode="cover"
          style={{ width: "100%", height: 156 }}
        />
        <View
          style={{
            marginTop: -26,
            padding: 16,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            backgroundColor: t.bg,
            gap: 8,
          }}
        >
          <Txt weight="heavy" size={22}>
            {deal.outlet}
          </Txt>
          <Offer deal={deal} />
        </View>
      </View>
      <Txt size={14} color={t.muted}>
        {source} demo · {deal.code}
        {rule
          ? " · From " + rupees(rule.minimumPaise) + " in eligible items"
          : ""}
      </Txt>
      {deal.choices.length > 1 && (
        <>
          <Txt weight="bold">Choose a combination</Txt>
          {deal.choices.map((x, i) => (
            <Option
              key={x.key}
              selected={i === choice}
              action={() => setChoice(i)}
              label={describe(x.products)}
              subtitle={
                x.totalPaise === null
                  ? x.discountPaise === null
                    ? "Fees unknown"
                    : rupees(before(x)) + " before fees if eligible"
                  : rupees(x.totalPaise) + " estimated"
              }
            />
          ))}
        </>
      )}
      <View
        style={{
          backgroundColor: t.bg,
          borderRadius: 16,
          padding: 16,
          gap: 10,
        }}
      >
        {c.products.map((x, i) => (
          <Amount
            key={x.sku + i}
            label={x.name + (x.eligible ? "" : " (excluded)")}
            value={rupees(x.unitPaise)}
          />
        ))}
        <Amount label="Food subtotal" value={rupees(c.food)} />
        <Amount
          label={
            (fees ? "Discount on " : "Possible discount on ") + rupees(c.base)
          }
          value={
            c.discountPaise === null ? "Unknown" : "−" + rupees(c.discountPaise)
          }
        />
        {!fees && c.discountPaise !== null && (
          <>
            <Amount label="Before fees if eligible" value={rupees(before(c))} />
            {difference > 0 && (
              <Txt weight="bold" size={14} color={t.primary}>
                {rupees(difference)} more before fees than{" "}
                {describe(deal.choices[0].products)}.
              </Txt>
            )}
          </>
        )}
        {fees && c.packing !== null ? (
          <>
            <Amount label="Packaging" value={rupees(c.packing)} />
            <Amount label="Platform fee" value={rupees(fees.platform)} />
            <Amount label="Tax" value={rupees(fees.tax)} />
            <Amount label="Delivery" value={rupees(fees.delivery)} />
            {fees.other !== 0 && (
              <Amount label="Other fees" value={rupees(fees.other)} />
            )}
          </>
        ) : (
          <Amount label="Mandatory charges" value="Unknown" />
        )}
        <View style={{ height: 1, backgroundColor: t.line }} />
        <Amount
          bold
          label="Estimated total"
          value={c.totalPaise === null ? "Check in app" : rupees(c.totalPaise)}
        />
        {c.totalPaise !== null && (
          <Txt weight="bold" color={t.primary} size={14}>
            {rupees(Math.abs(budget - c.totalPaise)) +
              (c.withinBudget ? " left in your budget" : " over budget")}
          </Txt>
        )}
      </View>
      <View style={[row, { gap: 9 }]}>
        <Info size={18} color={t.muted} />
        <Txt size={13} color={t.muted} style={{ flex: 1 }}>
          Sample menu and offers. This opens the provider homepage without
          adding items or applying a coupon.
        </Txt>
      </View>
      {failed && (
        <Txt accessibilityRole="alert">
          Could not open the provider. Please try again.
        </Txt>
      )}
      <Primary
        label={"Open " + source + " home"}
        icon={<ArrowUpRight color="white" size={18} />}
        onPress={() => Linking.openURL(home).catch(() => setFailed(true))}
      />
    </>
  );
}
