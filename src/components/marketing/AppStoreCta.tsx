import { APP_STORE_URL } from "@/lib/app-download";
import { cn } from "@/lib/utils";

type Props = {
  children?: string;
  /** "onAccent" is for emerald backgrounds. */
  tone?: "accent" | "onAccent";
  className?: string;
};

/** The main button on the public pages: opens the App Store listing. */
export function AppStoreCta({
  children = "Get the iPhone app",
  tone = "accent",
  className,
}: Props) {
  return (
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex min-h-[54px] items-center justify-center rounded-full px-8 font-display text-lg transition-colors",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
        tone === "accent"
          ? "bg-accent text-onAccent hover:bg-accent-hover focus-visible:outline-accent"
          : "bg-onAccent text-accent hover:bg-white focus-visible:outline-onAccent",
        className,
      )}
    >
      {children}
      <span className="sr-only"> (opens the App Store)</span>
    </a>
  );
}
