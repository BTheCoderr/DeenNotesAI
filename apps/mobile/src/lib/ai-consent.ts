import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "deennotes.mobile.ai-consent.v1";

export async function hasAiReflectionConsent(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function grantAiReflectionConsent(): Promise<void> {
  await AsyncStorage.setItem(KEY, "1");
}

export async function revokeAiReflectionConsent(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}