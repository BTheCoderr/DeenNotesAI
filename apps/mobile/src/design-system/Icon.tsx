import Svg, { Path } from "react-native-svg";

/** 24 x 24 line icons drawn for DeenNotes. Stroke 1.7, round caps and joins. */
export const iconPaths = {
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  up: "M5 15l7-7 7 7",
  down: "M5 9l7 7 7-7",
  close: "M6 6l12 12M18 6L6 18",
  gear: "M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2zM12 3.4l.8 2.2 2.2-.5.7 2.2 2.2.4-.3 2.2 1.7 1.5-1.7 1.5.3 2.2-2.2.4-.7 2.2-2.2-.5L12 20.6l-.8-2.2-2.2.5-.7-2.2-2.2-.4.3-2.2L4.7 12l1.7-1.5-.3-2.2 2.2-.4.7-2.2 2.2.5z",
  plus: "M12 5v14M5 12h14",
  search: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20",
  pen: "M5 19l1-4L16.500 4.500a2 2 0 0 1 3 3L9 18zM13 20h6",
  today: "M12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3.500v2M4.500 7l1.500 1.300M19.500 7L18 8.300M3 20.500h18",
  book: "M12 7c-2.500-2-5.500-2.300-9-2v13c3.500-.3 6.500 0 9 2 2.500-2 5.500-2.300 9-2V5c-3.500-.3-6.500 0-9 2zM12 7v13",
  prayer: "M5 21V11c0-4 4-5 7-8 3 3 7 4 7 8v10M9 21v-6c0-1.500 1.500-2 3-3.500 1.500 1.500 3 2 3 3.500v6",
  mark: "M7 3h10v18l-5-4.500L7 21z",
  play: "M8 5l11 7-11 7z",
  pause: "M8 5v14M16 5v14",
  share: "M12 15V3M8 7l4-4 4 4M5 12v8h14v-8",
  scroll: "M6 4h12v16H6zM9 8.500h6M9 12h6M9 15.500h4",
  more: "M5.500 12h.01M12 12h.01M18.500 12h.01",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21",
  pin: "M12 21s-7-6.500-7-11.500a7 7 0 0 1 14 0C19 14.500 12 21 12 21zM12 7.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  check: "M5 12.500l4.500 4.500L19 7.500",
  flag: "M6 21V4h11l-2.500 4L17 12H6",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4",
  bin: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.500 8.500l-2 5-5 2 2-5z",
  back15: "M5 5v5h5M5.500 10A8 8 0 1 1 4 14",
  fwd15: "M19 5v5h-5M18.500 10A8 8 0 1 0 20 14",
  circle: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
  person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20.500c.6-3.800 3.500-5.500 7.500-5.500s6.900 1.700 7.500 5.500",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100.9-1.100 1.800M12 16.800h.01",
  sound: "M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
} as const;

export type IconName = keyof typeof iconPaths;
type Props = { name: IconName; size?: number; color: string; stroke?: number };

/** Decorative by default: the control around it carries the accessibility label. */
export function Icon({ name, size = 24, color, stroke = 1.7 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={iconPaths[name]} fill={name === "play" ? color : "none"} stroke={color}
        strokeWidth={name === "more" ? 2.6 : stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
