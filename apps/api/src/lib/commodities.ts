// Commodity catalogue.
// Live sources: metals and oil from API Ninjas (free tier), soybeans from
// AurumRates (free, no key). Sesame is not exchange-traded and lithium carbonate
// has no free live feed, so both are simulated. Every live commodity has a
// deterministic simulated fallback used when its source is unavailable.

export type PriceMode = "live" | "simulated";
export type PriceProvider = "api-ninjas" | "aurum";

export interface CommoditySpec {
  slug: string;
  name: string;
  apiName?: string; // provider identifier (live only)
  provider?: PriceProvider; // which live source to use (default api-ninjas)
  base: number; // base price, also the fallback simulation anchor
  currency: string;
  unit: string;
  mode: PriceMode;
}

export const COMMODITY_CATALOG: CommoditySpec[] = [
  { slug: "sesame", name: "Sesame", base: 1850, currency: "USD", unit: "per tonne", mode: "simulated" },
  { slug: "soybeans", name: "Soybeans", apiName: "soybeans", provider: "aurum", base: 1276, currency: "USX", unit: "per bushel", mode: "live" },
  { slug: "lithium", name: "Lithium", base: 14000, currency: "USD", unit: "per tonne", mode: "simulated" },
  { slug: "gold", name: "Gold", apiName: "gold", base: 2600, currency: "USD", unit: "per troy ounce", mode: "live" },
  { slug: "silver", name: "Silver", apiName: "silver", base: 30, currency: "USD", unit: "per troy ounce", mode: "live" },
  { slug: "crude_oil", name: "Crude Oil (WTI)", apiName: "crude_oil", base: 70, currency: "USD", unit: "per barrel", mode: "live" },
  { slug: "brent_crude_oil", name: "Brent Crude Oil", apiName: "brent_crude_oil", base: 75, currency: "USD", unit: "per barrel", mode: "live" },
];

export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export function commoditySlug(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function findCommodity(slug: string): CommoditySpec | undefined {
  return COMMODITY_CATALOG.find((c) => c.slug === slug);
}

// Stable FNV-1a hash → deterministic pseudo-random in [-1, 1] per commodity/day,
// so simulated prices and charts are reproducible rather than jittering each run.
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function dailyDrift(slug: string, date: Date): number {
  const key = `${slug}-${date.toISOString().slice(0, 10)}`;
  return (hashString(key) % 10000) / 10000 * 2 - 1; // [-1, 1)
}

const AMPLITUDE = 0.05; // ±5% daily band

export function simulatedPrice(spec: CommoditySpec, date: Date): number {
  const price = spec.base * (1 + dailyDrift(spec.slug, date) * AMPLITUDE);
  return Math.round(price * 10000) / 10000;
}

// Day-over-day change for a simulated series (deterministic).
export function simulatedChangePercent(spec: CommoditySpec, date: Date): number {
  const today = simulatedPrice(spec, date);
  const yesterday = simulatedPrice(spec, new Date(date.getTime() - STALE_AFTER_MS));
  return Math.round(((today - yesterday) / yesterday) * 100 * 100) / 100;
}

export function isStale(fetchedAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - fetchedAt.getTime() > STALE_AFTER_MS;
}
