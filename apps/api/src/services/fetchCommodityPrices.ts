import { prisma } from "../db.js";
import { env } from "../env.js";
import {
  COMMODITY_CATALOG,
  type CommoditySpec,
  STALE_AFTER_MS,
  simulatedChangePercent,
  simulatedPrice,
} from "../lib/commodities.js";

const API_URL = "https://api.api-ninjas.com/v1/commodityprice";
const AURUM_URL = "https://aurumrates.com/api/v1/spot";

interface ResolvedPrice {
  commodity: string;
  name: string;
  price: number;
  currency: string;
  unit: string;
  source: string;
  simulated: boolean;
  change24hPercent: number | null;
}

function simulate(spec: CommoditySpec, at: Date): ResolvedPrice {
  return {
    commodity: spec.slug,
    name: spec.name,
    price: simulatedPrice(spec, at),
    currency: spec.currency,
    unit: spec.unit,
    // Fallbacks are clearly labelled as simulated so they are never mistaken for live data.
    source: spec.mode === "live" ? "simulated-fallback" : "simulated",
    simulated: true,
    change24hPercent: simulatedChangePercent(spec, at),
  };
}

async function fetchLive(spec: CommoditySpec, at: Date): Promise<ResolvedPrice> {
  if (!spec.apiName || !env.commodityApiKey) return simulate(spec, at);

  try {
    const res = await fetch(`${API_URL}?name=${encodeURIComponent(spec.apiName)}`, {
      headers: { "X-Api-Key": env.commodityApiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return simulate(spec, at);

    const body = (await res.json()) as { price?: number };
    if (typeof body.price !== "number") return simulate(spec, at);

    return {
      commodity: spec.slug,
      name: spec.name,
      price: body.price,
      currency: spec.currency,
      unit: spec.unit,
      source: "api-ninjas",
      simulated: false,
      change24hPercent: null,
    };
  } catch {
    // Network error, timeout, bad payload - fall back to labelled simulated data.
    return simulate(spec, at);
  }
}

// AurumRates: free, keyless near-real-time prices (used for soybeans). Returns
// { data: { <name>: { price, change_pct, ... } } }. Falls back to simulated.
async function fetchAurum(spec: CommoditySpec, at: Date): Promise<ResolvedPrice> {
  if (!spec.apiName) return simulate(spec, at);

  try {
    const res = await fetch(`${AURUM_URL}?metals=${encodeURIComponent(spec.apiName)}`, {
      headers: {
        "User-Agent": "prudent-monitoring/1.0",
        // Optional: only sent if an AurumRates key is configured (raises the quota).
        ...(env.aurumApiKey ? { "X-API-Key": env.aurumApiKey } : {}),
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return simulate(spec, at);

    const body = (await res.json()) as {
      data?: Record<string, { price?: number; change_pct?: number | null }>;
    };
    const row = spec.apiName ? body.data?.[spec.apiName] : undefined;
    if (!row || typeof row.price !== "number") return simulate(spec, at);

    return {
      commodity: spec.slug,
      name: spec.name,
      price: row.price,
      currency: spec.currency,
      unit: spec.unit,
      source: "aurumrates",
      simulated: false,
      change24hPercent: typeof row.change_pct === "number" ? row.change_pct : null,
    };
  } catch {
    return simulate(spec, at);
  }
}

// Dispatches a live commodity to its provider.
function fetchLivePrice(spec: CommoditySpec, at: Date): Promise<ResolvedPrice> {
  return spec.provider === "aurum" ? fetchAurum(spec, at) : fetchLive(spec, at);
}

// Fetches every catalogued commodity (live where possible, simulated otherwise)
// and persists one CommodityPrice row per commodity for the given timestamp.
export async function fetchCommodityPrices(at: Date = new Date()): Promise<ResolvedPrice[]> {
  const resolved = await Promise.all(
    COMMODITY_CATALOG.map((spec) =>
      spec.mode === "live" ? fetchLivePrice(spec, at) : Promise.resolve(simulate(spec, at)),
    ),
  );

  await prisma.commodityPrice.createMany({
    data: resolved.map((r) => ({
      commodity: r.commodity,
      name: r.name,
      price: r.price,
      currency: r.currency,
      unit: r.unit,
      source: r.source,
      simulated: r.simulated,
      change24hPercent: r.change24hPercent,
      fetchedAt: at,
    })),
  });

  return resolved;
}

// Seeds a deterministic simulated price series for the preceding `days` days
// (excluding today), so the charts have history to render. Live commodities use
// their simulated series here - there is no free historical feed.
export async function backfillCommodityPrices(days: number, until: Date = new Date()): Promise<void> {
  const rows = [];
  for (let i = days; i >= 1; i--) {
    const at = new Date(until.getTime() - i * STALE_AFTER_MS);
    for (const spec of COMMODITY_CATALOG) {
      rows.push({
        commodity: spec.slug,
        name: spec.name,
        price: simulatedPrice(spec, at),
        currency: spec.currency,
        unit: spec.unit,
        source: spec.mode === "live" ? "simulated-fallback" : "simulated",
        simulated: true,
        change24hPercent: simulatedChangePercent(spec, at),
        fetchedAt: at,
      });
    }
  }
  await prisma.commodityPrice.createMany({ data: rows });
}

// Full stored history for one commodity, oldest first.
export async function priceHistoryFor(slug: string) {
  return prisma.commodityPrice.findMany({
    where: { commodity: slug },
    orderBy: { fetchedAt: "asc" },
  });
}

// Latest stored price per commodity slug.
export async function latestPrices() {
  const rows = await prisma.commodityPrice.findMany({ orderBy: { fetchedAt: "desc" } });
  const byCommodity = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if (!byCommodity.has(row.commodity)) byCommodity.set(row.commodity, row);
  }
  return byCommodity;
}

export async function latestPriceFor(slug: string) {
  return prisma.commodityPrice.findFirst({
    where: { commodity: slug },
    orderBy: { fetchedAt: "desc" },
  });
}
