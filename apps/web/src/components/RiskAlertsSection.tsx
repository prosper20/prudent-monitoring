import type { RiskAlert } from "@/types";
import { formatDate, titleCase } from "@/lib/format";

const severityStyles: Record<RiskAlert["severity"], string> = {
  HIGH: "bg-red-100 text-red-700",
  MEDIUM: "bg-amber-100 text-amber-700",
  LOW: "bg-slate-100 text-slate-700",
};

export function RiskAlertsSection({ alerts }: { alerts: RiskAlert[] }) {
  const open = alerts.filter((a) => a.status === "OPEN");
  const resolved = alerts.filter((a) => a.status === "RESOLVED");

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Risk alerts</h2>
        {open.length > 0 && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
            {open.length} open
          </span>
        )}
      </div>

      {alerts.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No risk alerts.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {[...open, ...resolved].map((a) => (
            <li
              key={a.id}
              className={`rounded-lg border p-4 ${
                a.status === "OPEN" ? "border-red-200 bg-red-50/40" : "border-slate-200 opacity-70"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-900">{a.title}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${severityStyles[a.severity]}`}>
                  {titleCase(a.severity)}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {titleCase(a.source)}
                </span>
                {a.status === "RESOLVED" && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    Resolved
                  </span>
                )}
              </div>
              {a.description && <p className="mt-1 text-sm text-slate-600">{a.description}</p>}
              <p className="mt-1 text-xs text-slate-400">
                Raised {formatDate(a.createdAt)}
                {a.resolvedAt ? ` · resolved ${formatDate(a.resolvedAt)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
