type IconProps = { className?: string };

/** The iPhone app's own tab icons (apps/mobile/src/design-system/Icon.tsx). */
function LineIcon({ d, className }: IconProps & { d: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={d} />
    </svg>
  );
}

export function NavNotesIcon({ className }: IconProps) {
  return (
    <LineIcon
      className={className}
      d="M5 19l1-4L16.500 4.500a2 2 0 0 1 3 3L9 18zM13 20h6"
    />
  );
}

export function NavTodayIcon({ className }: IconProps) {
  return (
    <LineIcon
      className={className}
      d="M12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3.500v2M4.500 7l1.500 1.300M19.500 7L18 8.300M3 20.500h18"
    />
  );
}

export function NavNewFabIcon({ className }: IconProps) {
  return (
    <LineIcon
      className={className}
      d="M12 5v14M5 12h14"
    />
  );
}

export function NavQuranIcon({ className }: IconProps) {
  return (
    <LineIcon
      className={className}
      d="M12 7c-2.500-2-5.500-2.300-9-2v13c3.500-.3 6.500 0 9 2 2.500-2 5.500-2.300 9-2V5c-3.500-.3-6.500 0-9 2zM12 7v13"
    />
  );
}

export function NavPrayerIcon({ className }: IconProps) {
  return (
    <LineIcon
      className={className}
      d="M5 21V11c0-4 4-5 7-8 3 3 7 4 7 8v10M9 21v-6c0-1.500 1.500-2 3-3.500 1.500 1.500 3 2 3 3.500v6"
    />
  );
}

export function NavSettingsIcon({ className }: IconProps) {
  return (
    <LineIcon
      className={className}
      d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2zM12 3.4l.8 2.2 2.2-.5.7 2.2 2.2.4-.3 2.2 1.7 1.5-1.7 1.5.3 2.2-2.2.4-.7 2.2-2.2-.5L12 20.6l-.8-2.2-2.2.5-.7-2.2-2.2-.4.3-2.2L4.7 12l1.7-1.5-.3-2.2 2.2-.4.7-2.2 2.2.5z"
    />
  );
}
