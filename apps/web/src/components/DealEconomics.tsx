import type { MarketPrice } from "@/types";

interface Economics {
  procurementPrice: number | null;
  projectedSellingPrice: number | null;
  unitMargin: number | null;
  grossProfit: number | null;
  marginPercent: number | null;
}

const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function Cell({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "pos" | "neg";
}) {
  const color =
    tone === "pos" ? "text-emerald-600" : tone === "neg" ? "text-red-600" : "text-slate-900";
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-lg font-semibold ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export function DealEconomics({
  economics,
  marketPrice,
  unit,
  commodity,
}: {
  economics: Economics;
  marketPrice: MarketPrice | null;
  unit: string;
  commodity: string;
}) {
  const e = economics;
  const hasPrices = e.unitMargin !== null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-700">Projected economics</h2>

      {!hasPrices ? (
        <p className="mt-2 text-sm text-slate-400">
          Add a procurement price and a projected selling price to see projected margin and
          profitability.
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Cell label="Procurement price" value={fmt(e.procurementPrice!)} hint={`per ${unit}`} />
            <Cell
              label="Projected selling price"
              value={fmt(e.projectedSellingPrice!)}
              hint={`per ${unit}`}
            />
            <Cell
              label="Unit margin"
              value={fmt(e.unitMargin!)}
              hint={`per ${unit}`}
              tone={e.unitMargin! >= 0 ? "pos" : "neg"}
            />
            <Cell
              label="Projected gross profit"
              value={e.grossProfit !== null ? fmt(e.grossProfit) : "-"}
              hint={e.marginPercent !== null ? `${e.marginPercent}% margin` : undefined}
              tone={e.grossProfit !== null ? (e.grossProfit >= 0 ? "pos" : "neg") : undefined}
            />
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Margin figures are in the transaction's own currency; gross profit assumes the expected
            procurement volume.
          </p>
        </>
      )}

      {marketPrice && (
        <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <span className="font-medium text-slate-700">Market reference ({commodity}):</span>{" "}
          {marketPrice.currency} {fmt(marketPrice.price)} {marketPrice.unit} ·{" "}
          {marketPrice.simulated ? "simulated" : "live"} via {marketPrice.source}
          {marketPrice.change24hPercent !== null
            ? ` · ${marketPrice.change24hPercent >= 0 ? "+" : ""}${marketPrice.change24hPercent}% 24h`
            : ""}
        </div>
      )}
    </div>
  );
}
