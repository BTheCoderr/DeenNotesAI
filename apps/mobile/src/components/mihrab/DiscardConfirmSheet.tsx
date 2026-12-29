import { Sheet } from "../../design-system/Sheet";
import { Button } from "../../design-system/Button";
import { Text } from "../../design-system/Text";

type Props = {
  open: boolean;
  title?: string;
  body: string;
  keepLabel?: string;
  discardLabel?: string;
  onKeep: () => void;
  onDiscard: () => void;
};

export function DiscardConfirmSheet(props: Props) {
  const {
    open,
    title = "Discard changes?",
    body,
    keepLabel = "Keep writing",
    discardLabel = "Discard",
    onKeep,
    onDiscard,
  } = props;
  return (
    <Sheet open={open} title={title} onClose={onKeep}>
      <Text variant="secondary" style={{ marginBottom: 18 }}>
        {body}
      </Text>
      <Button label={keepLabel} onPress={onKeep} />
      <Button label={discardLabel} kind="destructive" onPress={onDiscard} style={{ marginTop: 10 }} />
    </Sheet>
  );
}