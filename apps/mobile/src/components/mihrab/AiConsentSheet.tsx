import { Sheet } from "../../design-system/Sheet";
import { Button } from "../../design-system/Button";
import { Text } from "../../design-system/Text";

type Props = {
  open: boolean;
  onDecline: () => void;
  onAccept: () => void;
};

/** Shown before the first AI reflection request in a session. */
export function AiConsentSheet({ open, onDecline, onAccept }: Props) {
  return (
    <Sheet open={open} title="AI reflection" onClose={onDecline}>
      <Text variant="secondary" style={{ marginBottom: 14 }}>
        Your words are sent to our server for this one request. They are not used to train public models.
        Shared daily limits still apply — you can always write notes yourself without AI.
      </Text>
      <Button label="Continue with AI" onPress={onAccept} />
      <Button label="Write without AI" kind="quiet" onPress={onDecline} style={{ marginTop: 10 }} />
    </Sheet>
  );
}