import Link from "next/link";

import { AppStoreCta } from "@/components/marketing/AppStoreCta";
import { PLUS_FEATURES } from "@/lib/plus";

type Props = { title: string; body: string };

/** Points a signed-in web user to Plus, which is sold only inside the iPhone app. */
export function PlusPanel({ title, body }: Props) {
  return (
    <section className="rounded-[20px] border border-accent bg-mint p-5 text-left sm:p-6">
      <h2 className="font-display text-2xl leading-tight text-accent">{title}</h2>
      <p className="mt-2 leading-relaxed text-ink">{body}</p>
      <ul className="mt-4 divide-y divide-accent/15 border-y border-accent/15">
        {PLUS_FEATURES.map((item) => (
          <li key={item} className="py-2.5 text-sm leading-relaxed text-ink">
            {item}
          </li>
        ))}
      </ul>
      <AppStoreCta className="mt-5 w-full sm:w-auto">Get Plus in the iPhone app</AppStoreCta>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Sign in there with this same account. The App Store shows the price first.{" "}
        <Link href="/terms" className="text-accent underline underline-offset-4">
          Terms
        </Link>
      </p>
    </section>
  );
}
