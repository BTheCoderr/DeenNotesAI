import Image from "next/image";

import { DeenNotesMark } from "@/components/brand/DeenNotesMark";
import { cn } from "@/lib/utils";
import type { EventEntry } from "@/shared/events";

type Props = { event: EventEntry; shape: "card" | "tall"; sizes: string; priority?: boolean; className?: string };

/** The campaign picture, or the DeenNotes arch until that picture is ready. */
export function EventArt({ event, shape, sizes, priority, className }: Props) {
  const frame = cn("relative flex items-center justify-center overflow-hidden bg-accent", shape === "card" ? "aspect-video" : "aspect-[4/5]", className);
  if (event.artwork) {
    return (
      <div className={frame}>
        <Image src={event.artwork[shape]} alt={event.artwork.alt} fill sizes={sizes} priority={priority} className="object-cover object-[50%_40%]" />
      </div>
    );
  }
  return (
    <div className={frame} aria-hidden>
      <DeenNotesMark tone="onAccent" className="absolute -right-[12%] -top-[20%] h-[150%] w-auto opacity-[0.07]" />
      <DeenNotesMark tone="onAccent" className={shape === "card" ? "h-1/2 w-auto" : "h-2/5 w-auto"} />
    </div>
  );
}
