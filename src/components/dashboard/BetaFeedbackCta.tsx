import Link from "next/link";

export function BetaFeedbackCta({ className }: { className?: string }) {
  return (
    <Link
      href="/contact"
      className={
        className ??
        "inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline"
      }
    >
      Send feedback
    </Link>
  );
}
