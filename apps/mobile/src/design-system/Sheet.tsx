import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PageTheme, useTheme } from "../theme/ThemeProvider";
import { haptic } from "../theme/haptics";
import { columnWidth, duration, ease, fixed, radius, size, space } from "../theme/tokens";
import { IconButton } from "./Button";
import { Text } from "./Text";

type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Return false to refuse a close, for example while a note is still being saved. */
  canClose?: () => boolean;
  /** Runs once the sheet has gone, so a full-screen page can open without being trapped behind it. */
  onClosed?: () => void;
  children: ReactNode;
};

/** Bottom sheet: sized by its content, up to 44 pt below the top. Drag the header down to close. */
export function Sheet(props: Props) {
  return (
    <PageTheme>
      <SheetPanel {...props} />
    </PageTheme>
  );
}

function SheetPanel({ open, title, onClose, canClose, onClosed, children }: Props) {
  const { c, still, rowGutter: gutter } = useTheme();
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const progress = useSharedValue(0); // 0 closed, 1 open
  const drag = useSharedValue(0);
  const panel = useSharedValue(height);
  const wasOpen = useRef(false);

  const shown = useRef(open);
  const closed = useRef(onClosed);
  useEffect(() => { closed.current = onClosed; }, [onClosed]);
  useEffect(() => {
    if (mounted) { shown.current = true; return; }
    if (!shown.current) return;
    shown.current = false;
    const id = setTimeout(() => closed.current?.(), 60);
    return () => clearTimeout(id);
  }, [mounted]);

  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (!mounted) return;
    if (open && !wasOpen.current) haptic("selection");
    wasOpen.current = open;
    if (open) drag.set(0);
    progress.set(withTiming(open ? 1 : 0, { duration: still ? 0 : duration.sheet, easing: Easing.bezier(...ease) }, (finished) => {
      if (finished && !open) scheduleOnRN(setMounted, false);
    }));
  }, [drag, mounted, open, progress, still]);

  const settle = useCallback(() => { drag.set(withTiming(0, { duration: still ? 0 : duration.sheet, easing: Easing.bezier(...ease) })); }, [drag, still]);
  const requestClose = useCallback(() => { if (canClose && !canClose()) settle(); else onClose(); }, [canClose, onClose, settle]);

  const pan = Gesture.Pan()
    .onUpdate((event) => { drag.set(event.translationY > 0 ? event.translationY : event.translationY / 8); })
    .onEnd((event) => {
      const far = event.translationY > 120;
      const fast = event.translationY > 24 && event.velocityY > 550;
      if (far || fast) scheduleOnRN(requestClose); else scheduleOnRN(settle);
    });

  const scrim = useAnimatedStyle(() => ({ opacity: progress.value }), [progress]);
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * panel.value * 1.04 + drag.value }] }), [drag, panel, progress]);

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={requestClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: fixed.scrim }, scrim]}>
          <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Close" onPress={requestClose} />
        </Animated.View>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} pointerEvents="box-none" style={{ flex: 1, justifyContent: "flex-end" }}>
          <Animated.View accessibilityViewIsModal onLayout={(event) => { panel.set(event.nativeEvent.layout.height); }}
            style={[{ width: "100%", maxWidth: columnWidth + 2 * space.gutter, alignSelf: "center", maxHeight: height - 44, flexShrink: 1, backgroundColor: c.sheet, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet }, sheet]}>
            <GestureDetector gesture={pan}>
              <View style={{ paddingTop: 10, paddingHorizontal: gutter, paddingBottom: 6 }}>
                <View style={{ width: size.grabberW, height: size.grabberH, borderRadius: 3, backgroundColor: c.line, alignSelf: "center", marginBottom: 10 }} />
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
                  <IconButton icon="close" label="Close" onPress={requestClose} />
                </View>
              </View>
            </GestureDetector>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 20 + bottom }}>
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
