import type { InvestorAccess } from "@/types";

export function InvestorAccessList({ access }: { access: InvestorAccess[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-700">Investor access</h2>
      <p className="mt-1 text-xs text-slate-500">
        Investors financing your transactions can view the monitoring data for those transactions.
      </p>

      {access.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No investors have access yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {access.map((a) => (
            <li key={a.investor} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
              <span className="font-medium text-slate-900">{a.investor}</span>
              <span className="text-right text-sm text-slate-500">
                {a.transactions.join(", ")}
                <span className="block text-xs text-slate-400">
                  {a.transactions.length} transaction{a.transactions.length === 1 ? "" : "s"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
