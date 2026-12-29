import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

import type { CustomerInfo, PurchasesPackage } from "react-native-purchases";
import Purchases from "react-native-purchases";

import { getPremiumEntitlementId, getRevenueCatIosApiKey } from "./expo-extra";

import { COPY_SUBSCRIPTIONS_UNAVAILABLE } from "../../contracts/review-user-copy";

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

/** Best-effort; safe no-op when key absent or Android (iOS storefront primary). */
export async function configureRevenueCatBootstrap(): Promise<void> {
  if (configured || !isRevenueCatAvailable()) return;
  try {
    const apiKey = getRevenueCatIosApiKey();
    await Purchases.configure({ apiKey });
    Purchases.setLogLevel(__DEV__ ? Purchases.LOG_LEVEL.DEBUG : Purchases.LOG_LEVEL.ERROR);
    configured = true;
  } catch {
    /* Keep `configured` false — UI must not call Purchases until bootstrap succeeds. */
  }
}

export function isPurchasesConfigured(): boolean {
  return configured;
}

export function premiumActiveFromCustomerInfo(info: CustomerInfo | null): boolean {
  if (!info) return false;
  const id = getPremiumEntitlementId();
  return Boolean(info.entitlements.active[id]?.isActive);
}

export async function fetchCustomerInfoSafe(): Promise<CustomerInfo | null> {
  try {
    if (!isPurchasesConfigured()) return null;
    return await Purchases.getCustomerInfo();
  } catch {
    return null;
  }
}

export async function logoutRevenueCatIfConfigured(): Promise<void> {
  try {
    if (!isPurchasesConfigured()) return;
    await Purchases.logOut();
  } catch {
    /* ignore logout noise */
  }
}

export async function loginRevenueCatWithUserId(appUserId: string): Promise<void> {
  try {
    await configureRevenueCatBootstrap();
    if (!isPurchasesConfigured()) return;
    await Purchases.logIn(appUserId);
  } catch {
    /* anon continues */
  }
}

export async function restorePurchasesNative(): Promise<CustomerInfo | null> {
  await configureRevenueCatBootstrap();
  if (!isPurchasesConfigured()) return null;
  return Purchases.restorePurchases();
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<CustomerInfo> {
  await configureRevenueCatBootstrap();
  if (!isPurchasesConfigured()) {
    throw new Error(COPY_SUBSCRIPTIONS_UNAVAILABLE);
  }
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo;
}
