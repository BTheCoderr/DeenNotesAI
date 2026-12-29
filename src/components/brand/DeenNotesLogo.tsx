import { cn } from "@/lib/utils";

import { type BrandSize, logoHeight } from "./brand-classes";

type Props = { size?: BrandSize; className?: string };

/** Mihrab Bookmark mark with the DeenNotes AI name, from the final logo artwork. */
export function DeenNotesLogo({ size = "md", className }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small static SVG, nothing to optimise
    <img
      src="/brand/wordmark-primary.svg"
      alt="DeenNotes AI"
      width={1200}
      height={243}
      className={cn("w-auto shrink-0", logoHeight[size], className)}
    />
  );
}
