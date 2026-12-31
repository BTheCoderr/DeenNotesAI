import AsyncStorage from "@react-native-async-storage/async-storage";
import { ownedNoteKeys } from "@shared/device-library";
import { JOURNEYS_KEY } from "../journeys/storage";
import { LIBRARY_META_KEY } from "../library/meta-storage";
import { removeOwnedPending } from "../khutbah-pending";
import { removeOwnedRecordings } from "../khutbah-recordings-storage";
import { STORAGE_PREMIUM_ENTITLEMENT_CACHE } from "../../contracts/premium";
import { REST_KEY } from "../rest-mode-store";
import { scopedStorageKey } from "../owner-scope";
import { clearContinueReading } from "../quran-continue-reading";
import { clearReflectionLibrary } from "../reflection-library";
import { RECAP_KEY } from "../recap/recap-storage";
import { clearSalahPlanner } from "../salah-planner-storage";

const OWNER_SCOPED_BASES = [
  "deennotes.mobile.ramadan-companion.v1",
  "deennotes.mobile.ramadan-preparation.v1",
  "deennotes.mobile.personalization.v1",
  "deennotes.mobile.today-dashboard.v1",
  "deennotes.mobile.sessions.v1",
  "deennotes.mobile.subscription-presentation.v1",
  "deennotes.mobile.live-activity.v1",
  REST_KEY,
  LIBRARY_META_KEY,
  JOURNEYS_KEY,
  RECAP_KEY,
] as const;

/** Not kept by account, but they say what someone read or did on this phone, so they go when an account is deleted. */
const PRACTICE_TRACES = [
  "deennotes.mobile.today-rhythm.v1",
  "deennotes.mobile.quran.readingProgress.v1",
  "deennotes.mobile.quran.readingProgress.v2",
  "deennotes.mobile.quran.lastRecitation.v1",
  "deennotes.mobile.continuity.visits.v1",
  STORAGE_PREMIUM_ENTITLEMENT_CACHE,
] as const;

const COMPOSE_DRAFT_PREFIX = "deennotes.mobile.compose-draft.v1.";

export async function clearAllLocalPersistedAppData(owner: string): Promise<void> {
  const results = await Promise.allSettled([
    removeOwnedRecordings(owner),
    removeOwnedPending(owner),
    clearContinueReading(owner),
    clearReflectionLibrary(owner),
    clearSalahPlanner(owner),
    (async () => {
      const keys = await AsyncStorage.getAllKeys();
      const remove = [
        ...ownedNoteKeys(owner, keys),
        ...PRACTICE_TRACES,
        ...OWNER_SCOPED_BASES.map((base) => scopedStorageKey(base, owner)),
        `${scopedStorageKey(LIBRARY_META_KEY, owner)}:damaged`,
        `${scopedStorageKey(JOURNEYS_KEY, owner)}:damaged`,
        ...keys.filter((key) => key.startsWith(`${COMPOSE_DRAFT_PREFIX}`) && key.endsWith(`.${owner}`)),
      ];
      if (remove.length) await AsyncStorage.multiRemove([...new Set(remove)]);
    })(),
  ]);
  if (results.some((result) => result.status === "rejected")) throw new Error("Device cleanup incomplete");
}
