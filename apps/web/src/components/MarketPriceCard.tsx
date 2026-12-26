import type { MarketPrice } from "@/types";

function formatPrice(p: MarketPrice): string {
  return `${p.currency} ${p.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function lastUpdated(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function MarketPriceCard({ commodity, price }: { commodity: string; price: MarketPrice | null }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-700">Market price - {commodity}</h2>

      {!price ? (
        <p className="mt-3 text-sm text-slate-400">No market price available.</p>
      ) : (
        <div className="mt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900">{formatPrice(price)}</span>
            <span className="text-sm text-slate-500">{price.unit}</span>
            {price.change24hPercent !== null && (
              <span
                className={`text-sm font-medium ${
                  price.change24hPercent >= 0 ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {price.change24hPercent >= 0 ? "▲" : "▼"} {Math.abs(price.change24hPercent)}%
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {price.simulated ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">
                Simulated data
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700">
                Live
              </span>
            )}
            {price.stale && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-700">
                Stale (&gt;24h)
              </span>
            )}
            <span className="text-slate-400">
              {price.source} · updated {lastUpdated(price.fetchedAt)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
