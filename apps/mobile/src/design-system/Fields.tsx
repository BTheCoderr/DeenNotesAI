import { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { haptic } from "../theme/haptics";
import { font, radius, size } from "../theme/tokens";
import { Icon } from "./Icon";
import { Text } from "./Text";

type SegmentedProps<T extends string> = { options: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string };
export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: "row", backgroundColor: c.bg2, borderRadius: radius.segment, padding: 3 }}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable key={option.id} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => { if (!on) { haptic("selection"); onChange(option.id); } }}
            style={{ flex: 1, minHeight: size.segment, borderRadius: radius.segmentInner, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.fill : "transparent" }}>
            <Text variant="secondary" tone={on ? "onFill" : "muted"} center numberOfLines={1} adjustsFontSizeToFit style={on && { fontWeight: "600" }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SearchField({ label, icon = true, ...rest }: TextInputProps & { label: string; icon?: boolean }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: size.field, paddingHorizontal: 14, borderRadius: radius.field, backgroundColor: c.bg2, borderWidth: 2, borderColor: focused ? c.gold : c.bg2 }}>
      {icon ? <Icon name="search" size={20} color={c.muted} /> : null}
      <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} selectionColor={c.emerald} autoCorrect={false} clearButtonMode="while-editing" {...rest}
        onFocus={(event) => { setFocused(true); rest.onFocus?.(event); }} onBlur={(event) => { setFocused(false); rest.onBlur?.(event); }}
        style={{ flex: 1, minHeight: size.touch, fontSize: 16, color: c.ink }} />
    </View>
  );
}

/** The writing surface for notes. `bare` is the full-screen note editor. */
export function NoteInput({ label, bare, minHeight = size.inputMin, ...rest }: TextInputProps & { label: string; bare?: boolean; minHeight?: number }) {
  const { c, k } = useTheme();
  const [focused, setFocused] = useState(false);
  const fontSize = bare ? 21 * k : 19;
  return (
    <TextInput multiline textAlignVertical="top" accessibilityLabel={label} placeholderTextColor={c.muted} selectionColor={c.emerald} {...rest}
      onFocus={(event) => { setFocused(true); rest.onFocus?.(event); }} onBlur={(event) => { setFocused(false); rest.onBlur?.(event); }}
      style={{ minHeight, padding: bare ? 0 : 14, borderRadius: bare ? 0 : radius.input, borderWidth: bare ? 0 : 2, borderColor: focused ? c.gold : c.bg2, backgroundColor: bare ? "transparent" : c.bg2, fontFamily: font.serif, fontSize, lineHeight: Math.round(fontSize * 1.45), color: c.ink }} />
  );
}
