/** Isolated development preview prices. Never used in production builds. */
export const DEV_PREVIEW_MONTHLY_AMOUNT = 7.99;
export const DEV_PREVIEW_ANNUAL_AMOUNT = 79.99;
export const DEV_PREVIEW_MONTHLY_PRICE = "$7.99";
export const DEV_PREVIEW_ANNUAL_PRICE = "$79.99";

export function developmentPreviewOfferingsAllowed(input: {
  isDev: boolean;
  purchasesAvailable: boolean;
}): boolean {
  return input.isDev === true && input.purchasesAvailable === false;
}

export function annualSavingsPercent(monthlyAmount: number, annualAmount: number): number | null {
  if (!(monthlyAmount > 0) || !(annualAmount > 0)) return null;
  const yearlyMonthly = monthlyAmount * 12;
  if (!(yearlyMonthly > 0) || annualAmount >= yearlyMonthly) return null;
  return Math.max(0, Math.round((1 - annualAmount / yearlyMonthly) * 100));
}

export const COPY_PREVIEW_PRICING =
  "Preview pricing for development. These amounts are not App Store prices and cannot be purchased.";

export const COPY_PREVIEW_PURCHASE_DISABLED =
  "Purchases stay off in this development preview. A store build uses live RevenueCat offerings.";
