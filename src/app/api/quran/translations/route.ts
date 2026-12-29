import { sdkDatasetMeta } from "@/lib/quran/env";
import { guardQuranOrExecute, safeQuranApiSuccess } from "@/app/api/quran/_shared";
import { fetchTranslationResources } from "@/lib/quran/tafsir";

export async function GET() {
  return guardQuranOrExecute(async () => {
    const translations = await fetchTranslationResources();
    return safeQuranApiSuccess(
      { translations },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      },
      sdkDatasetMeta(),
    );
  });
}
