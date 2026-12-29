import type { Metadata } from "next";

import { DeenNotesLogo } from "@/components/brand/DeenNotesLogo";
import { DeenNotesMark } from "@/components/brand/DeenNotesMark";

export const metadata: Metadata = {
  title: "Brand",
  description: "DeenNotes AI logo reference.",
  robots: { index: false },
};

const ICONS = [
  { src: "/brand/app-icon-light.svg", label: "App icon" },
  { src: "/brand/app-icon-dark.svg", label: "App icon, dark" },
] as const;

export default function BrandSheetPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-14 px-6 py-16">
      <h1 className="font-display text-4xl text-accent">Mihrab Bookmark</h1>
      <DeenNotesLogo size="lg" />
      <div className="flex flex-wrap gap-10">
        {ICONS.map(({ src, label }) => (
          <figure key={src}>
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG */}
            <img src={src} alt="" width={112} height={112} className="rounded-[26px]" />
            <figcaption className="mt-3 text-sm text-muted">{label}</figcaption>
          </figure>
        ))}
        <figure>
          <DeenNotesMark className="h-28 w-auto" />
          <figcaption className="mt-3 text-sm text-muted">Mark alone</figcaption>
        </figure>
      </div>
      <p className="border-t border-line pt-6 text-sm text-muted">
        Artwork is in public/brand. Components are in src/components/brand.
      </p>
    </main>
  );
}
