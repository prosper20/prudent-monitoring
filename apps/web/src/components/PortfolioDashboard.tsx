import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import type { DashboardSummary } from "@/types";
import { formatNaira, formatDate, titleCase } from "@/lib/format";

function StatCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${accent ?? "text-slate-900"}`}>{value}</p>
    </div>
  );
}

export function PortfolioDashboard({
  title,
  subtitle,
  summary,
  children,
}: {
  title: string;
  subtitle: string;
  summary: DashboardSummary;
  children?: ReactNode;
}) {
  const { totals, deals, openAlerts, recentReports } = summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Outstanding exposure" value={formatNaira(totals.outstandingExposure)} />
        <StatCard label="Capital deployed" value={formatNaira(totals.capitalDeployed)} />
        <StatCard label="Transactions" value={`${totals.dealCount} (${totals.activeCount} active)`} />
        <StatCard
          label="Open risk alerts"
          value={String(totals.openAlerts)}
          accent={totals.openAlerts > 0 ? "text-red-600" : "text-emerald-600"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-700">Transactions</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Reference</th>
                <th className="px-4 py-2">Counterparty</th>
                <th className="px-4 py-2 text-right">Outstanding</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deals.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2">
                    <Link to={`/transactions/${d.id}`} className="font-medium text-slate-900 hover:underline">
                      {d.reference}
                    </Link>
                    {d.procurementShortfall && (
                      <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                        Risk
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">{d.investee}</td>
                  <td className="px-4 py-2 text-right">{formatNaira(d.outstandingExposure)}</td>
                  <td className="px-4 py-2">{titleCase(d.status)}</td>
                </tr>
              ))}
              {deals.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                    No transactions.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-700">Open risk alerts</h2>
            {openAlerts.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">None open.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {openAlerts.map((a, i) => (
                  <li key={i} className="text-sm">
                    <Link to={`/transactions/${a.dealId}`} className="font-medium text-slate-900 hover:underline">
                      {a.dealReference}
                    </Link>
                    <span className="text-slate-500"> - {a.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-700">Recent published reports</h2>
            {recentReports.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">No published reports yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {recentReports.map((r, i) => (
                  <li key={i} className="text-sm">
                    <Link to={`/transactions/${r.dealId}`} className="font-medium text-slate-900 hover:underline">
                      {r.dealReference}
                    </Link>
                    <span className="text-slate-500"> - {r.title}</span>
                    <span className="block text-xs text-slate-400">{formatDate(r.publishedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}
