type Props = {
  className?: string;
  /** "onAccent" is for emerald backgrounds. */
  tone?: "light" | "onAccent";
};

const TONES = {
  light: { arch: "#B08A3E", left: "#0B4634", right: "#2F6B55" },
  onAccent: { arch: "#C9A45C", left: "#F8F2E4", right: "#DCCFAF" },
} as const;

/** The Mihrab Bookmark. Same paths as public/brand/secondary-mark.svg; size it by height. */
export function DeenNotesMark({ className = "h-8 w-auto", tone = "light" }: Props) {
  const c = TONES[tone];
  return (
    <svg
      viewBox="272 146 480 716"
      className={`shrink-0 ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        fill={c.arch}
        d="M286 706V488C286 344 396 268 512 158C628 268 738 344 738 488V706H698V488C698 366 606 302 512 214C418 302 326 366 326 488V706Z"
      />
      <path fill={c.left} d="M380 850V506C380 408 446 366 512 298V734Z" />
      <path fill={c.right} d="M644 850V506C644 408 578 366 512 298V734Z" />
    </svg>
  );
}
