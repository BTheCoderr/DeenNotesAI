import { HStack, Image, ProgressView, Text, VStack } from "@expo/ui/swift-ui";
import { font, foregroundStyle, padding } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

export type PrayerCountdownProps = {
  kind: string;
  title: string;
  localTime: string;
  startMs: number;
  endMs: number;
  ramadanDay: number | null;
};

const PrayerCountdownActivity = (props: PrayerCountdownProps, environment: LiveActivityEnvironment) => {
  "widget";
  const emerald = environment.isLuminanceReduced ? "#EFE8D6" : "#0B4634";
  const ivory = environment.colorScheme === "dark" ? "#EFE8D6" : "#0B4634";
  const gold = "#C9A45C";
  const start = new Date(props.startMs);
  const end = new Date(props.endMs);
  const dayLine = props.ramadanDay ? `Ramadan day ${props.ramadanDay}` : "DeenNotes";

  return {
    banner: (
      <VStack modifiers={[padding({ all: 14 })]}>
        <HStack>
          <Image systemName="bookmark.fill" color={emerald} />
          <Text modifiers={[font({ weight: "bold", size: 16 }), foregroundStyle(emerald)]}>{props.title}</Text>
        </HStack>
        <Text
          modifiers={[font({ size: 28, weight: "semibold" }), foregroundStyle(ivory)]}
          timerInterval={{ lower: start, upper: end }}
          countsDown
        />
        <Text modifiers={[font({ size: 13 }), foregroundStyle(gold)]}>{props.localTime}</Text>
        <Text modifiers={[font({ size: 12 })]}>{dayLine}</Text>
        <ProgressView timerInterval={{ lower: start, upper: end }} countsDown />
      </VStack>
    ),
    compactLeading: <Image systemName="bookmark.fill" color={emerald} />,
    compactTrailing: <Text timerInterval={{ lower: start, upper: end }} countsDown />,
    minimal: <Image systemName="bookmark.fill" color={emerald} />,
    expandedLeading: (
      <VStack modifiers={[padding({ all: 8 })]}>
        <Image systemName="bookmark.fill" color={emerald} />
        <Text modifiers={[font({ size: 12 })]}>{props.title}</Text>
      </VStack>
    ),
    expandedTrailing: (
      <Text modifiers={[font({ weight: "bold", size: 20 })]} timerInterval={{ lower: start, upper: end }} countsDown />
    ),
    expandedBottom: (
      <VStack modifiers={[padding({ all: 8 })]}>
        <Text>{props.localTime}</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(gold)]}>{dayLine}</Text>
      </VStack>
    ),
  };
};

export default createLiveActivity("PrayerCountdown", PrayerCountdownActivity);
