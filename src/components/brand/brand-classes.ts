export type BrandSize = "sm" | "md" | "lg";

/** Height of the full logo (mark and name). */
export const logoHeight: Record<BrandSize, string> = {
  sm: "h-7",
  md: "h-8",
  lg: "h-9 md:h-10",
};

/** Live-text name, for share cards that are exported as pictures. */
export const wordmarkText: Record<BrandSize, string> = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-xl md:text-2xl",
};
