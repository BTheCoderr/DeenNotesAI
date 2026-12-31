import { HStack, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { accessibilityLabel, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

import { NO_CITY, type PrayerWidgetProps } from "../lib/widget/prayer-timeline";

/**
 * The next prayer, on the Home Screen and the Lock Screen. iOS runs this function on its own, outside the app,
 * so everything it needs is inside it. The colours are the ones in theme/tokens.ts.
 */
const NextPrayer = (props: PrayerWidgetProps, environment: WidgetEnvironment) => {
  "widget";
  const family = environment.widgetFamily;
  const said = props.next ? `Next prayer, ${props.next}, ${props.time}` : props.message;
  const open = widgetURL("deennotes://prayer");

  // The Lock Screen gives its own colour and ground.
  if (family === "accessoryInline") return <Text modifiers={[open]}>{props.next ? `${props.next} ${props.time}` : "Open DeenNotes"}</Text>;
  if (family === "accessoryRectangular") {
    return (
      <VStack alignment="leading" modifiers={[open, accessibilityLabel(said), containerBackground("clear", "widget")]}>
        <Text modifiers={[font({ size: 13 })]}>{props.next ? "Next prayer" : "DeenNotes"}</Text>
        <Text modifiers={[font({ size: props.next ? 20 : 13, weight: "semibold" }), lineLimit(2), minimumScaleFactor(0.7)]}>{props.next ? `${props.next} ${props.time}` : props.message}</Text>
      </VStack>
    );
  }

  const isDark = environment.colorScheme === "dark";
  const bg = isDark ? "#0D1814" : "#FBF7EC";
  const ink = isDark ? "#EFE8D6" : "#14261F";
  const muted = isDark ? "#A9AE9F" : "#5B6259";
  const emerald = isDark ? "#8CC7AE" : "#0B4634";
  const gold = isDark ? "#D6B570" : "#77591A";
  const page = [open, containerBackground(bg, "widget")];

  if (!props.next) {
    return (
      <VStack alignment="leading" spacing={6} modifiers={page}>
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(gold)]}>DeenNotes</Text>
        <Text modifiers={[font({ size: 16, design: "serif" }), foregroundStyle(ink), minimumScaleFactor(0.7)]}>{props.message}</Text>
        <Spacer />
      </VStack>
    );
  }

  const next = (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(gold)]}>Next prayer</Text>
      <Text modifiers={[font({ size: 24, weight: "medium", design: "serif" }), foregroundStyle(emerald), lineLimit(1), minimumScaleFactor(0.7)]}>{props.next}</Text>
      <Text modifiers={[font({ size: 20 }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{props.time}</Text>
      <Spacer />
      {props.place ? <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>{props.place}</Text> : null}
    </VStack>
  );
  if (family !== "systemMedium") {
    return (
      <HStack modifiers={[...page, accessibilityLabel(said)]}>
        {next}
        <Spacer />
      </HStack>
    );
  }
  return (
    <HStack spacing={20} modifiers={page}>
      {next}
      <Spacer />
      <VStack spacing={5} modifiers={[frame({ width: 140 })]}>
        {props.day.map((row) => (
          <HStack key={row.name}>
            <Text modifiers={[font({ size: 13, weight: row.next ? "semibold" : "regular" }), foregroundStyle(row.next ? emerald : muted)]}>{row.name}</Text>
            <Spacer />
            <Text modifiers={[font({ size: 13, weight: row.next ? "semibold" : "regular" }), foregroundStyle(row.next ? emerald : ink)]}>{row.time}</Text>
          </HStack>
        ))}
      </VStack>
    </HStack>
  );
};

export default createWidget<PrayerWidgetProps>("NextPrayer", NextPrayer, NO_CITY);
