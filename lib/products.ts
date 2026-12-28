export const TIERS = ["free", "premium", "elite"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_NAME: Record<Tier, string> = { free: "Free", premium: "Premium", elite: "Elite" };
export const formatPrice = (cents: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
