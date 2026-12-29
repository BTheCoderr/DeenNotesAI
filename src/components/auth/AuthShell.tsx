import Link from "next/link";
import type { ReactNode } from "react";

import { DeenNotesLogo } from "@/components/brand/DeenNotesLogo";
import { DeenNotesMark } from "@/components/brand/DeenNotesMark";

type Props = {
  title: string;
  intro: string;
  children: ReactNode;
  /** Emerald side panel on wide screens. */
  aside?: { title: string; points: readonly string[] };
};

/** Shared page frame for sign-up, sign-in and password reset. */
export function AuthShell({ title, intro, children, aside }: Props) {
  return (
    <div className={aside ? "grid min-h-dvh lg:grid-cols-2" : "min-h-dvh"}>
      <div className="flex flex-col px-5 py-6 sm:px-8">
        <Link
          href="/"
          className="w-fit rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <DeenNotesLogo size="md" />
        </Link>
        <main className="mx-auto w-full max-w-md flex-1 pb-12 pt-10 sm:pt-16">
          <h1 className="font-display text-4xl leading-tight text-accent">{title}</h1>
          <p className="mt-3 leading-relaxed text-muted">{intro}</p>
          <div className="mt-8">{children}</div>
        </main>
      </div>
      {aside ? (
        <aside className="hidden flex-col justify-center bg-accent px-12 text-onAccent lg:flex xl:px-20">
          <DeenNotesMark tone="onAccent" className="h-24 w-auto self-start" />
          <h2 className="mt-10 max-w-md font-display text-4xl leading-tight">{aside.title}</h2>
          <ul className="mt-8 max-w-md divide-y divide-onAccent/20 border-y border-onAccent/20">
            {aside.points.map((point) => (
              <li key={point} className="py-4 leading-relaxed">
                {point}
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </div>
  );
}
