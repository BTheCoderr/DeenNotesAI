import { useSyncExternalStore } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Toast } from "../design-system/Chrome";
import { clearToast, currentToast, subscribeToast } from "../lib/toast";

export function ToastHost() {
  const toast = useSyncExternalStore(subscribeToast, currentToast, currentToast);
  const { bottom } = useSafeAreaInsets();
  return <Toast toast={toast} onDone={clearToast} bottom={Math.max(bottom, 10) + 76} />;
}
