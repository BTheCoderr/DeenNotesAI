import type { User } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";

import { Row } from "../../design-system/Row";
import { emailUpdatesChoice, wantsEmailUpdates } from "../../lib/account/email-updates";
import { supabase } from "../../lib/supabase";
import { showToast } from "../../lib/toast";

/** Turns news by email on or off for the signed-in account. */
export function EmailUpdatesRow({ user }: { user: User }) {
  const [wanted, setWanted] = useState(() => wantsEmailUpdates(user.user_metadata));
  const [busy, setBusy] = useState(false);
  /** Once they change it here, a slower answer from the server must not flip it back. */
  const changed = useRef(false);

  // The choice may have been changed on the website since this phone signed in.
  useEffect(() => {
    let alive = true;
    void supabase?.auth.getUser().then(({ data }) => {
      if (alive && !changed.current && data.user) setWanted(wantsEmailUpdates(data.user.user_metadata));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  async function change() {
    if (!supabase || busy) return;
    const next = !wanted;
    changed.current = true;
    setWanted(next);
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: emailUpdatesChoice(next) });
      if (error) throw error;
    } catch {
      setWanted(!next);
      showToast("That was not saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <Row kind="switch" title="News by email" sub="Now and then, about DeenNotes" value={wanted} disabled={busy} onPress={() => void change()} />;
}
