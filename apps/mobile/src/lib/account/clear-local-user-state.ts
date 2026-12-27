import AsyncStorage from "@react-native-async-storage/async-storage";
import { ownedNoteKeys } from "@shared/device-library";
import { removeOwnedRecordings } from "../khutbah-recordings-storage";

export async function clearAllLocalPersistedAppData(owner: string): Promise<void> {
  const results = await Promise.allSettled([
    removeOwnedRecordings(owner),
    (async () => {
      const remove = ownedNoteKeys(owner, await AsyncStorage.getAllKeys());
      if (remove.length) await AsyncStorage.multiRemove(remove);
    })(),
  ]);
  if (results.some(result => result.status === "rejected")) throw new Error("Device cleanup incomplete");
}
