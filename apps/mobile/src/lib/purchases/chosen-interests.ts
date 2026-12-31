import AsyncStorage from "@react-native-async-storage/async-storage";

/** What someone chose during setup. Read on the phone only, and never sent anywhere. */
export async function readChosenInterests(): Promise<string[]> {
  try {
    const goals = JSON.parse((await AsyncStorage.getItem("deennotes.mobile.onboarding.answers.v1")) ?? "null")?.journeyGoals;
    return Array.isArray(goals) ? goals.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
