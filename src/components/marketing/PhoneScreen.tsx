import Image from "next/image";

import { SHOWS_UPCOMING_APP } from "@/lib/app-download";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  alt: string;
  className?: string;
  /** Set for the picture visible on first load. */
  priority?: boolean;
};

/** A real screen from the iPhone app. */
export function PhoneScreen({ src, alt, className, priority }: Props) {
  return (
    <figure className={cn("w-full max-w-[290px]", className)}>
      <div className="overflow-hidden rounded-[2.6rem] border-[7px] border-ink bg-background">
        <Image
          src={src}
          alt={alt}
          width={720}
          height={1558}
          sizes="290px"
          priority={priority}
          className="h-auto w-full"
        />
      </div>
      {SHOWS_UPCOMING_APP ? (
        <figcaption className="mt-3 text-center text-sm text-muted">
          Coming in the next update
        </figcaption>
      ) : null}
    </figure>
  );
}
