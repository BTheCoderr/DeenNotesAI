import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import { useChapters } from "../../src/api/hooks/useChapters";
import { ScreenErrorBoundary } from "../../src/components/ScreenErrorBoundary";
import { useQuranPlayback } from "../../src/context/QuranPlaybackContext";
import {
  readContinueReading,
  type ContinueReadingState,
} from "../../src/lib/quran-continue-reading";
import { readQuranReadingProgressV1 } from "../../src/lib/quran-reading-progress";
import type { QuranBookmarkV1 } from "../../src/types/quran-reading";
import { QuranLibraryScreen } from "../../src/screens/mihrab/QuranLibraryScreen";

export default function QuranTab() {
  return (
    <ScreenErrorBoundary scope="quran-list">
      <QuranTabInner />
    </ScreenErrorBoundary>
  );
}

function QuranTabInner() {
  const { data, isLoading } = useChapters();
  const playback = useQuranPlayback();
  const playbackReserve = playback.hasActiveMiniStrip ? 168 : 0;
  const [cont, setCont] = useState<ContinueReadingState | null>(null);
  const [bookmarks, setBookmarks] = useState<QuranBookmarkV1[]>([]);

  const chapters = useMemo(() => data?.chapters ?? [], [data?.chapters]);

  const reload = useCallback(() => {
    void readContinueReading().then(setCont);
    void readQuranReadingProgressV1().then((p) => {
      setBookmarks(p.bookmarks ?? []);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return (
    <QuranLibraryScreen
      chapters={chapters}
      continueReading={cont}
      bookmarks={bookmarks}
      onBookmarksChanged={reload}
      loading={isLoading}
      listBottomPad={Math.max(120, 120 + playbackReserve)}
    />
  );
}