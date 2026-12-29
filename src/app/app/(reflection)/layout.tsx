import Link from "next/link";

import { DeenNotesLogo } from "@/components/brand/DeenNotesLogo";

export default function ReflectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-mint/50 bg-background/90 backdrop-blur-md">
        <div className="max-w-md mx-auto px-4 py-4">
          <div className="flex justify-center">
            <Link
              href="/app"
              aria-label="DeenNotes — App home"
              className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <DeenNotesLogo size="sm" />
            </Link>
          </div>
        </div>
      </header>
      <div className="min-h-dvh bg-gradient-to-b from-[#FBF7EC] via-[#FBF7EC] to-[#F2EAD6] pb-24">
        {children}
      </div>
    </>
  );
}
