import Link from "next/link";

const LINKS = [
  { href: "/events", label: "Journeys" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

export function SiteFooterNav() {
  return (
    <nav
      aria-label="More"
      className="flex flex-wrap justify-center gap-x-2 text-sm font-medium text-accent"
    >
      {LINKS.map(({ href, label }) => (
        <Link key={href} href={href} className="px-3 py-3 hover:underline underline-offset-4">
          {label}
        </Link>
      ))}
    </nav>
  );
}
