import AsyncStorage from "@react-native-async-storage/async-storage";
import { notePrefix } from "@shared/ayah-note";
import { RECORDINGS_KEY } from "../khutbah-recordings-storage";

// Recordings have no owner IDs. Keep their index alongside the files.
export async function clearAllLocalPersistedAppData(owner: string): Promise<void> {
  if (!owner) throw new Error("Missing account");
  const keys = await AsyncStorage.getAllKeys();
  const remove = keys.filter(key => key !== RECORDINGS_KEY &&
    (!key.startsWith("deennotes.ayah.v1:") || key.startsWith(notePrefix(owner))));
  if (remove.length) await AsyncStorage.multiRemove(remove);
}
