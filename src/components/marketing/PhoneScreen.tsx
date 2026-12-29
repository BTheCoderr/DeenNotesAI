import Image from "next/image";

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
    <div
      className={cn(
        "w-full max-w-[290px] overflow-hidden rounded-[2.6rem] border-[7px] border-ink bg-background",
        className,
      )}
    >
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
  );
}
