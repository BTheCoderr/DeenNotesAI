import type { ReactNode } from "react";

import { SiteFooterNav } from "@/components/marketing/SiteFooterNav";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  /** Optional narrower measure for dense legal prose */
  narrow?: boolean;
};

/** Shared page frame for About, Contact, Privacy and Terms. */
export function PublicArticleLayout({ children, narrow }: Props) {
  return (
    <div className="min-h-dvh bg-background">
      <SiteHeader />
      <main
        className={cn("mx-auto px-5 py-12 sm:px-8 sm:py-16", narrow ? "max-w-2xl" : "max-w-3xl")}
      >
        <article>{children}</article>
      </main>
      <div className="py-4">
        <SiteFooterNav />
      </div>
    </div>
  );
}
