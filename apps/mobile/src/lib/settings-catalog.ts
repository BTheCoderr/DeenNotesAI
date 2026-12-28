export type SettingsDestination = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  aliases: string[];
  section: string;
};

export const SETTINGS_CATALOG: SettingsDestination[] = [
  { id: "account", title: "Account", subtitle: "Sign in, sync, and account management", href: "/settings/account", aliases: ["profile", "sign in", "guest", "sync"], section: "Profile" },
  { id: "membership", title: "DeenNotes Plus", subtitle: "Membership, plans, and restore", href: "/settings/membership", aliases: ["plus", "subscription", "restore", "plans"], section: "Membership" },
  { id: "customize-today", title: "Customize Today", subtitle: "Order, hide, and focus", href: "/settings/customize-today", aliases: ["dashboard", "today", "layout"], section: "Personalization" },
  { id: "appearance", title: "Appearance", subtitle: "Light, dark, or match system", href: "/settings/appearance", aliases: ["theme", "dark", "light"], section: "Personalization" },
  { id: "language", title: "Language", subtitle: "Reflection language", href: "/settings/language", aliases: ["translation language", "locale"], section: "Personalization" },
  { id: "learning", title: "Learning mode", subtitle: "Gentler language", href: "/settings/learning-mode", aliases: ["beginner", "new to islam"], section: "Personalization" },
  { id: "accessibility", title: "Accessibility", subtitle: "Reading size and motion", href: "/settings/accessibility", aliases: ["text size", "reduce motion", "dynamic type"], section: "Personalization" },
  { id: "prayer", title: "Prayer preferences", subtitle: "Method, reminders, and place", href: "/settings/prayer", aliases: ["salah", "calculation"], section: "Worship" },
  { id: "calculation", title: "Calculation method", subtitle: "How prayer times are calculated", href: "/settings/prayer", aliases: ["isna", "mwl", "umm al-qura"], section: "Worship" },
  { id: "location", title: "Location", subtitle: "City or precise location", href: "/settings/location", aliases: ["city", "gps"], section: "Worship" },
  { id: "qibla", title: "Qibla", subtitle: "Compass and location", href: "/qibla", aliases: ["direction", "compass"], section: "Worship" },
  { id: "hijri", title: "Hijri and Ramadan", subtitle: "Calendar adjustment and preparation", href: "/settings/hijri", aliases: ["ramadan", "moon", "calendar"], section: "Worship" },
  { id: "quran", title: "Quran reading", subtitle: "Translation, reciter, and playback", href: "/settings/quran", aliases: ["reciter", "arabic", "translation"], section: "Quran" },
  { id: "offline", title: "Downloads and offline", subtitle: "Saved surahs and audio", href: "/settings/offline", aliases: ["download", "cache"], section: "Quran" },
  { id: "folders", title: "Folders", subtitle: "How reflections are organized", href: "/settings/folders", aliases: ["journal", "library"], section: "Reflections" },
  { id: "recordings", title: "Recordings", subtitle: "Khutbah audio on this device", href: "/settings/recordings", aliases: ["khutbah", "microphone"], section: "Reflections" },
  { id: "ai", title: "AI consent", subtitle: "When written notes may be used", href: "/settings/ai-consent", aliases: ["consent", "groq"], section: "Reflections" },
  { id: "history", title: "Reflection history", subtitle: "Saved reflections", href: "/(tabs)/reflect", aliases: ["notes", "history"], section: "Reflections" },
  { id: "notifications", title: "Notifications and Live Activities", subtitle: "Reminders and countdowns", href: "/settings/notifications", aliases: ["iftar", "fajr", "lock screen", "reminders"], section: "Notifications" },
  { id: "privacy", title: "Privacy", subtitle: "What stays on this device", href: "/settings/privacy", aliases: ["analytics", "data"], section: "Privacy" },
  { id: "data", title: "Local data", subtitle: "Reset personalization", href: "/settings/data", aliases: ["reset", "export"], section: "Privacy" },
  { id: "faq", title: "Help and FAQ", subtitle: "Common questions", href: "/settings/faq", aliases: ["help", "support"], section: "Support" },
  { id: "feedback", title: "Feedback", subtitle: "Send a note", href: "/settings/feedback", aliases: ["contact"], section: "Support" },
  { id: "invite", title: "Invite a friend", subtitle: "Share DeenNotes", href: "/settings/invite", aliases: ["share"], section: "Support" },
  { id: "about", title: "About", subtitle: "Version and purpose", href: "/settings/about", aliases: ["version"], section: "Support" },
  { id: "privacy-policy", title: "Privacy policy", subtitle: "How DeenNotes handles data", href: "/settings/privacy", aliases: ["policy"], section: "Support" },
  { id: "terms", title: "Terms", subtitle: "Terms of use", href: "/settings/terms", aliases: ["legal"], section: "Support" },
];

export function searchSettings(query: string): SettingsDestination[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return SETTINGS_CATALOG.filter((item) => {
    const hay = [item.title, item.subtitle, item.section, ...item.aliases].join(" ").toLowerCase();
    return hay.includes(q);
  });
}
