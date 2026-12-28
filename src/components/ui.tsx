import { createContext, useContext, type ReactNode } from "react";
import {
  Text,
  View,
  Modal,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  type PressableProps,
  type TextProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Check from "lucide-react-native/icons/check";
import X from "lucide-react-native/icons/x";
import * as Switch from "@rn-primitives/switch";
import { themes } from "../theme";

export const ThemeContext = createContext(themes[0]);
export const useTheme = () => useContext(ThemeContext);
export const row: ViewStyle = { flexDirection: "row", alignItems: "center" };
export const between: ViewStyle = { ...row, justifyContent: "space-between" };
type Font = "regular" | "medium" | "bold" | "heavy";
export function Txt({
  weight = "medium",
  size = 15,
  color,
  style,
  ...props
}: TextProps & { weight?: Font; size?: number; color?: string }) {
  const t = useTheme();
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: weight,
          fontSize: size,
          color: color ?? t.ink,
          letterSpacing: size >= 20 ? -0.65 : -0.13,
        },
        style,
      ]}
    />
  );
}
export function Tap({
  style,
  ...props
}: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }, style]}
    />
  );
}
export function Chip({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  const t = useTheme();
  return (
    <Tap
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        paddingHorizontal: 15,
        borderRadius: 22,
        minHeight: 44,
        justifyContent: "center",
        backgroundColor: selected ? t.hero : "white",
        borderWidth: 1,
        borderColor: selected ? t.hero : t.line,
      }}
    >
      <Txt weight="bold" size={14} color={selected ? "white" : t.ink}>
        {label}
      </Txt>
    </Tap>
  );
}
export function Primary({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Tap
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        row,
        {
          gap: 9,
          borderRadius: 16,
          justifyContent: "center",
          minHeight: 52,
          padding: 12,
          backgroundColor: t.hero,
        },
      ]}
    >
      <Txt weight="bold" size={16} color="white">
        {label}
      </Txt>
      {icon}
    </Tap>
  );
}
export function Option({
  label,
  subtitle,
  action,
  selected,
  icon,
}: {
  label: string;
  subtitle?: string;
  action: () => void;
  selected: boolean;
  icon?: ReactNode;
}) {
  const t = useTheme();
  return (
    <Tap
      accessibilityState={{ selected }}
      onPress={action}
      style={[
        row,
        {
          padding: 15,
          borderRadius: 16,
          borderWidth: 1,
          gap: 12,
          borderColor: selected ? t.primary : t.line,
          backgroundColor: selected ? t.soft : "white",
        },
      ]}
    >
      {icon}
      <View style={{ flex: 1, gap: 3 }}>
        <Txt weight="bold">{label}</Txt>
        {subtitle && (
          <Txt size={13} color={t.muted}>
            {subtitle}
          </Txt>
        )}
      </View>
      {selected && <Check size={20} color={t.primary} />}
    </Tap>
  );
}
export function Toggle({
  label,
  checked,
  change,
}: {
  label: string;
  checked: boolean;
  change: (b: boolean) => void;
}) {
  const t = useTheme();
  return (
    <View style={[between, { minHeight: 44 }]}>
      <Txt style={{ flex: 1, paddingRight: 10 }}>{label}</Txt>
      <Switch.Root
        accessibilityLabel={label}
        checked={checked}
        onCheckedChange={change}
        hitSlop={9}
        style={{
          width: 48,
          height: 28,
          padding: 3,
          justifyContent: "center",
          backgroundColor: checked ? t.primary : "#737F7D",
          borderRadius: 30,
        }}
      >
        <Switch.Thumb
          style={{
            height: 22,
            width: 22,
            borderRadius: 22,
            backgroundColor: "white",
            transform: [{ translateX: checked ? 20 : 0 }],
          }}
        />
      </Switch.Root>
    </View>
  );
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const t = useTheme(),
    { width, height } = useWindowDimensions(),
    inset = useSafeAreaInsets(),
    desktop = width >= 640;
  return (
    <Modal
      visible
      animationType="fade"
      transparent
      onRequestClose={close}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: desktop ? "center" : "flex-end",
          alignItems: "center",
        }}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: "#081b20a6" }]}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: "white",
            width: "100%",
            maxWidth: 520,
            maxHeight: height * 0.91,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            borderRadius: desktop ? 24 : 0,
            paddingBottom: desktop ? 20 : Math.max(18, inset.bottom),
          }}
        >
          <View
            style={[
              between,
              {
                paddingLeft: 21,
                paddingRight: 12,
                paddingTop: 14,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderColor: t.line,
              },
            ]}
          >
            <Txt
              accessibilityRole="header"
              size={21}
              weight="heavy"
              style={{ flex: 1 }}
            >
              {title}
            </Txt>
            <Tap
              onPress={close}
              accessibilityLabel="Close dialog"
              style={{ padding: 11 }}
            >
              <X size={22} color={t.ink} />
            </Tap>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 21,
              paddingTop: 18,
              paddingBottom: 5,
              gap: 14,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
