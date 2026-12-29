import { useEffect } from "react";

import { useNetworkStatus } from "../context/NetworkStatusContext";
import { showToast } from "../lib/toast";

/** Says it once when the connection drops. Pages that need a connection explain themselves and offer to try again. */
export function OfflineNotice() {
  const { isOffline } = useNetworkStatus();
  useEffect(() => {
    if (isOffline) showToast("You are offline. What is saved on this phone still opens.");
  }, [isOffline]);
  return null;
}
