import { useState } from "react";
import { View, TextInput } from "react-native";
import { Txt, Primary, Toggle, Chip, useTheme, row } from "./ui";
import { defaults, rupees, type Filters } from "../pricing/menu";

export function Budget({
  value,
  save,
}: {
  value: number;
  save: (budget: number) => void;
}) {
  const t = useTheme();
  const [input, setInput] = useState(String(value / 100));
  const amount = Number(input);
  const [invalid, setInvalid] = useState(false);
  function submit() {
    if (!/^\d{1,4}$/.test(input) || amount < 1) {
      setInvalid(true);
      return;
    }
    save(amount * 100);
  }
  return (
    <>
      <Txt color={t.muted}>
        Maximum amount to pay, including fees and taxes.
      </Txt>
      <View
        style={[
          row,
          {
            gap: 8,
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 15,
            backgroundColor: t.soft,
          },
        ]}
      >
        <Txt size={28} weight="heavy" color={t.primary}>
          ₹
        </Txt>
        <TextInput
          accessibilityLabel="Budget in rupees"
          value={input}
          keyboardType="number-pad"
          maxLength={4}
          selectTextOnFocus
          onChangeText={(v) => {
            setInvalid(false);
            setInput(v);
          }}
          onSubmitEditing={submit}
          style={{ color: t.ink, fontFamily: "heavy", fontSize: 32, flex: 1 }}
        />
      </View>
      {invalid && (
        <Txt accessibilityRole="alert">
          Enter a whole amount between ₹1 and ₹9,999.
        </Txt>
      )}
      <View style={[row, { flexWrap: "wrap", gap: 7 }]}>
        {[60, 80, 100, 150].map((n) => (
          <Chip
            label={"₹" + n}
            selected={amount === n}
            onPress={() => {
              setInvalid(false);
              setInput(String(n));
            }}
            key={n}
          />
        ))}
      </View>
      <Primary label="Update budget" onPress={submit} />
    </>
  );
}
export function Refine({
  value,
  save,
}: {
  value: Filters;
  save: (f: Filters) => void;
}) {
  const t = useTheme(),
    [draft, set] = useState(value);
  return (
    <>
      <Toggle
        label="Within budget only"
        checked={draft.within}
        change={(within) => set({ ...draft, within })}
      />
      <Toggle
        label="Confirmed vegetarian items"
        checked={draft.veg}
        change={(veg) => set({ ...draft, veg })}
      />
      <Txt weight="bold">Food limit before discounts</Txt>
      <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
        {[15000, 19900, 21000, 25000].map((foodLimit) => (
          <Chip
            key={foodLimit}
            label={rupees(foodLimit)}
            selected={draft.foodLimit === foodLimit}
            onPress={() => set({ ...draft, foodLimit })}
          />
        ))}
      </View>
      <Txt weight="bold">Minimum discount rate</Txt>
      <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
        {[0, 7000, 8000].map((rate) => (
          <Chip
            key={rate}
            label={rate ? rate / 100 + "%" : "Any"}
            selected={draft.rate === rate}
            onPress={() => set({ ...draft, rate })}
          />
        ))}
      </View>
      <Toggle
        label="Discount cap of ₹140 or more"
        checked={draft.cap > 0}
        change={(v) => set({ ...draft, cap: v ? 14000 : 0 })}
      />
      <Txt size={13} color={t.muted}>
        Percentage filters exclude flat discounts. Offers with missing charges
        stay outside budget matches.
      </Txt>
      <View style={[row, { gap: 10 }]}>
        <Chip label="Reset" selected={false} onPress={() => set(defaults)} />
        <View style={{ flex: 1 }}>
          <Primary label="Apply filters" onPress={() => save(draft)} />
        </View>
      </View>
    </>
  );
}
