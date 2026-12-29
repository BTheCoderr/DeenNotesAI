import { useLocalSearchParams } from "expo-router";

import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { useMobileSession } from "../../src/hooks/useMobileSession";
import { KhutbahRecordingDetailScreen } from "../../src/screens/mihrab/KhutbahRecordingDetailScreen";

export default function RecordingDetailScreen() {
  const auth = useMobileSession();
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const raw = params.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  if (!id) return null;
  return (
    <ScreenErrorBoundary scope="recording-detail">
      <KhutbahRecordingDetailScreen key={`${owner ?? "guest"}:${id}`} id={id} owner={owner} />
    </ScreenErrorBoundary>
  );
}