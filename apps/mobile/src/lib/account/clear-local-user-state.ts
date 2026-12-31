import AsyncStorage from "@react-native-async-storage/async-storage";
import { ownedNoteKeys } from "@shared/device-library";
import { JOURNEYS_KEY } from "../journeys/storage";
import { LIBRARY_META_KEY } from "../library/meta-storage";
import { removeOwnedRecordings } from "../khutbah-recordings-storage";
import { scopedStorageKey } from "../owner-scope";
import { clearContinueReading } from "../quran-continue-reading";
import { clearReflectionLibrary } from "../reflection-library";
import { clearSalahPlanner } from "../salah-planner-storage";

const OWNER_SCOPED_BASES = [
  "deennotes.mobile.ramadan-companion.v1",
  "deennotes.mobile.ramadan-preparation.v1",
  "deennotes.mobile.personalization.v1",
  "deennotes.mobile.today-dashboard.v1",
  "deennotes.mobile.sessions.v1",
  "deennotes.mobile.subscription-presentation.v1",
  "deennotes.mobile.live-activity.v1",
  LIBRARY_META_KEY,
  JOURNEYS_KEY,
] as const;

const COMPOSE_DRAFT_PREFIX = "deennotes.mobile.compose-draft.v1.";

export async function clearAllLocalPersistedAppData(owner: string): Promise<void> {
  const results = await Promise.allSettled([
    removeOwnedRecordings(owner),
    clearContinueReading(owner),
    clearReflectionLibrary(owner),
    clearSalahPlanner(owner),
    (async () => {
      const keys = await AsyncStorage.getAllKeys();
      const remove = [
        ...ownedNoteKeys(owner, keys),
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
