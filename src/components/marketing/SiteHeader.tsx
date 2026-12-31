import Link from "next/link";

import { DeenNotesLogo } from "@/components/brand/DeenNotesLogo";
import { APP_STORE_URL } from "@/lib/app-download";

const focus =
  "rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
        <Link href="/" className={focus}>
          <DeenNotesLogo size="md" />
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium" aria-label="Site">
          <Link href="/events" className={`hidden px-4 py-3 text-ink hover:text-accent md:inline-flex ${focus}`}>
            Journeys
          </Link>
          <Link
            href="/#plus"
            className={`hidden px-4 py-3 text-ink hover:text-accent sm:inline-flex ${focus}`}
          >
            Free and Plus
          </Link>
          <Link href="/login" className={`px-3 py-3 text-accent sm:px-4 ${focus}`}>
            Sign in
          </Link>
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`hidden bg-accent px-5 py-3 text-onAccent hover:bg-accent-hover sm:inline-flex ${focus}`}
          >
            Get the app
          </a>
        </nav>
      </div>
    </header>
  );
}
