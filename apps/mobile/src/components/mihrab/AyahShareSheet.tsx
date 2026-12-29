import { View } from "react-native";

import { Button } from "../../design-system/Button";
import { Sheet } from "../../design-system/Sheet";
import { ShareCard, type AyahContent } from "../../design-system/Quran";
import { Text } from "../../design-system/Text";

type Props = {
  open: boolean;
  ayah: AyahContent;
  surahName: string;
  onClose: () => void;
  onShareText: () => void;
};

/** Preview card matching handoff — text share uses live verse API elsewhere. */
export function AyahShareSheet({ open, ayah, surahName, onClose, onShareText }: Props) {
  return (
    <Sheet open={open} title="Share ayah" onClose={onClose}>
      <Text variant="secondary" style={{ marginBottom: 12 }}>
        Your personal note is never included.
      </Text>
      <View style={{ marginBottom: 16 }}>
        <ShareCard ayah={ayah} surahName={surahName} />
      </View>
      <Button label="Share as text" onPress={onShareText} />
    </Sheet>
  );
}