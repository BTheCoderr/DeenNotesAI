import { cn } from "@/lib/utils";

import { type BrandSize, wordmarkText } from "./brand-classes";

type Props = { size?: BrandSize; className?: string };

/** The name as live text. Use DeenNotesLogo unless the result is exported as a picture. */
export function DeenNotesWordmark({ size = "md", className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline font-display font-medium leading-none text-accent",
        wordmarkText[size],
        className,
      )}
    >
      DeenNotes
      <span className="ml-[0.25em] text-[0.6em] text-goldText">AI</span>
    </span>
  );
}
