import type { PartyRollup } from "@/types";
import { formatNaira } from "@/lib/format";

function BreakdownTable({ title, rows }: { title: string; rows: PartyRollup[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2">Name</th>
            <th className="px-4 py-2 text-right">Deals</th>
            <th className="px-4 py-2 text-right">Outstanding</th>
            <th className="px-4 py-2 text-right">Alerts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.name}>
              <td className="px-4 py-2 font-medium text-slate-900">{r.name}</td>
              <td className="px-4 py-2 text-right">{r.dealCount}</td>
              <td className="px-4 py-2 text-right">{formatNaira(r.outstandingExposure)}</td>
              <td className={`px-4 py-2 text-right ${r.openAlerts > 0 ? "text-red-600" : "text-slate-500"}`}>
                {r.openAlerts}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ExposureBreakdown({
  byInvestor,
  byInvestee,
}: {
  byInvestor: PartyRollup[];
  byInvestee: PartyRollup[];
}) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <BreakdownTable title="Exposure by investor" rows={byInvestor} />
      <BreakdownTable title="Exposure by investee" rows={byInvestee} />
    </div>
  );
}
