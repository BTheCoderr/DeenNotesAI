import { DEFAULT_SITE_ORIGIN, eventDates, inviteText, websiteEventUrl } from "@shared/events";
import * as Clipboard from "expo-clipboard";
import { type ComponentRef, useRef, useState } from "react";
import { Platform, Share, View } from "react-native";

import { Button } from "../../design-system/Button";
import { Mark } from "../../design-system/Mark";
import { Row } from "../../design-system/Row";
import { Sheet } from "../../design-system/Sheet";
import { ErrorNote } from "../../design-system/Status";
import { Text } from "../../design-system/Text";
import { logProductEvent } from "../../lib/analytics/mobile-product-events";
import type { Journey } from "../../lib/journeys/registry";
import { canSharePicture, sharePicture } from "../../lib/share/picture";
import { showToast } from "../../lib/toast";
import { fixed, radius } from "../../theme/tokens";
import { JourneyArt } from "./JourneyArt";

/** The website the app was built for, so a custom domain needs no change here. */
const ORIGIN = process.env.EXPO_PUBLIC_NEXT_ORIGIN?.trim() || DEFAULT_SITE_ORIGIN;

/** Invites someone to a journey. It has the public page and nothing about the person who shares it. */
export function ShareJourney({ journey, onClose }: { journey: Journey; onClose: () => void }) {
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = websiteEventUrl(journey, ORIGIN);
  const message = inviteText(journey);

  async function send(action: () => Promise<boolean>) {
    setBusy(true);
    setFailed(false);
    try {
      if (await action()) {
        logProductEvent("share_completed");
        onClose();
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  // Android's share menu has no place for a link, so it goes at the end of the words.
  const link = async () => (await Share.share(Platform.OS === "ios" ? { message, url } : { message: `${message}\n${url}` })).action === Share.sharedAction;
  const copy = async () => {
    await Clipboard.setStringAsync(url);
    showToast("Link copied");
    return true;
  };

  return (
    <Sheet open title="Invite a friend" onClose={onClose} canClose={() => !busy}>
      <View ref={card} collapsable={false} style={{ backgroundColor: fixed.cardBg, borderRadius: radius.card, overflow: "hidden" }}>
        <JourneyArt slug={journey.slug} square />
        <View style={{ padding: 22, alignItems: "center", gap: 8 }}>
          <Text variant="heading" center maxFontSizeMultiplier={1.2} style={{ color: fixed.cardInk }}>{journey.title}</Text>
          <Text variant="secondary" center maxFontSizeMultiplier={1.2} style={{ color: fixed.cardInk }}>{journey.short}</Text>
          <Text variant="small" center maxFontSizeMultiplier={1.2} style={{ color: fixed.launchGold }}>{eventDates(journey)}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginTop: 6 }}>
            <Mark height={26} page={fixed.cardInk} />
            <Text variant="subheading" maxFontSizeMultiplier={1} style={{ color: fixed.cardInk }}>DeenNotes</Text>
          </View>
        </View>
      </View>
      <Button label="Share the link" icon="share" busy={busy} onPress={() => void send(link)} style={{ marginTop: 16 }} />
      <View style={{ marginTop: 8 }}>
        {canSharePicture ? <Row first title="Share this card as a picture" disabled={busy} onPress={() => void send(() => sharePicture(card))} /> : null}
        <Row first={!canSharePicture} title="Copy the link" sub={url.replace(/^https?:\/\//, "")} onPress={() => void send(copy)} />
      </View>
      {failed ? <ErrorNote>That could not be shared. Nothing was sent. Please try again.</ErrorNote> : null}
      <Text variant="small" center style={{ marginTop: 12 }}>Your reflections, name and progress are never included.</Text>
    </Sheet>
  );
}
