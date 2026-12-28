import { useMobileSession } from "../../src/hooks/useMobileSession";
import { KhutbahRecordingsScreen } from "../../src/screens/mihrab/KhutbahRecordingsScreen";

export default function KhutbahRecordingsRoute() {
  const auth = useMobileSession();
  if (!auth.ready) return null;
  const owner = auth.session?.user.id ?? null;
  return <KhutbahRecordingsScreen key={owner ?? "guest"} owner={owner} />;
}