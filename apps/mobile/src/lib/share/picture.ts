import { Platform, Share, TurboModuleRegistry } from "react-native";

type Target = Parameters<(typeof import("react-native-view-shot"))["captureRef"]>[0];

/** Pictures need a part that older installs do not have. Those keep sharing as text. Android's share sheet here takes text only. */
export const canSharePicture = Platform.OS === "ios" && TurboModuleRegistry.get("RNViewShot") != null;

/** Shares exactly the card on the screen, as a picture. The copy stays in the phone's temporary files. */
export async function sharePicture(card: Target): Promise<boolean> {
  // Loaded only when used, so an install without it still opens.
  const { captureRef } = await import("react-native-view-shot");
  const saved = await captureRef(card, { format: "png", quality: 1, result: "tmpfile", fileName: "DeenNotes" });
  return (await Share.share({ url: saved.startsWith("file://") ? saved : `file://${saved}` })).action === Share.sharedAction;
}
