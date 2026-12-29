import { View } from "react-native";

import { Button } from "../../design-system/Button";
import { Sheet } from "../../design-system/Sheet";
import { Text } from "../../design-system/Text";

type Props = {
  open: boolean;
  onDecline: () => void;
  onAccept: () => void;
};

const POINTS = [
  "It helps shape what you wrote. It does not give rulings or explain the ayah.",
  "Nothing is sent until you ask, each time. Recordings are never sent.",
  "You can turn this off in Settings.",
];

/** Shown once, before the first AI request. Names the service that receives the words. */
export function AiConsentSheet({ open, onDecline, onAccept }: Props) {
  return (
    <Sheet open={open} title="Before AI helps" onClose={onDecline}>
      <Text variant="lead">To shape a reflection, DeenNotes sends what you have typed to Groq, the AI service we use.</Text>
      <View style={{ marginVertical: 16, gap: 10 }}>
        {POINTS.map((line) => (
          <Text key={line} variant="secondary">
            {line}
          </Text>
        ))}
      </View>
      <Button label="Allow and continue" onPress={onAccept} />
      <Button kind="text" label="Not now" onPress={onDecline} />
    </Sheet>
  );
}
