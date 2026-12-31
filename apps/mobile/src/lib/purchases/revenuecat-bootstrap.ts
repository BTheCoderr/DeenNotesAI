import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

import type { CustomerInfo } from "react-native-purchases";
import Purchases from "react-native-purchases";

import { getPremiumEntitlementId, getRevenueCatIosApiKey } from "./expo-extra";

import type { StoreSdk } from "./premium-session";

let configured = false;

/**
 * False only inside Expo Go with an App Store key: there is no native store there, and RevenueCat
 * rejects the key. Test Store (`test_`) and web (`rcb_`) keys still work. Dev and App Store builds
 * never report `storeClient`.
 */
function keyWorksInThisApp(apiKey: string): boolean {
  if (Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) return true;
  return apiKey.startsWith("test_") || apiKey.startsWith("rcb_");
}

export function isRevenueCatAvailable(): boolean {
  if (Platform.OS !== "ios") return false;
  const apiKey = getRevenueCatIosApiKey();
  return Boolean(apiKey) && keyWorksInThisApp(apiKey);
}

let configuring: Promise<void> | null = null;
/** Starts the SDK once, however many ask at the same time. A failure can be tried again. */
export function configureRevenueCatBootstrap(): Promise<void> {
  if (configured || !isRevenueCatAvailable()) return Promise.resolve();
  configuring ??= (async () => {
    try {
      await Purchases.configure({ apiKey: getRevenueCatIosApiKey() });
      Purchases.setLogLevel(__DEV__ ? Purchases.LOG_LEVEL.DEBUG : Purchases.LOG_LEVEL.ERROR);
      configured = true;
    } catch {
      /* Keep `configured` false — UI must not call Purchases until bootstrap succeeds. */
    } finally {
      configuring = null;
    }
  })();
  return configuring;
}

export function isPurchasesConfigured(): boolean {
  return configured;
}

export function premiumActiveFromCustomerInfo(info: CustomerInfo | null): boolean {
  if (!info) return false;
  const id = getPremiumEntitlementId();
  return Boolean(info.entitlements.active[id]?.isActive);
}

export const storeSdk: StoreSdk<CustomerInfo> = {
  ready: async () => {
    await configureRevenueCatBootstrap();
    return configured;
  },
  currentUser: async () => ({ id: await Purchases.getAppUserID(), anonymous: await Purchases.isAnonymous() }),
  logIn: (id) => Purchases.logIn(id),
  logOut: () => Purchases.logOut(),
  info: () => Purchases.getCustomerInfo(),
  active: premiumActiveFromCustomerInfo,
};
