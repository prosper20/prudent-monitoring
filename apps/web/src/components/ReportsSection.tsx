import { useEffect, useRef, useState } from "react";
import { api, ApiError, assetUrl } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import { portalBase, type MonitoringReport } from "@/types";
import { formatDate } from "@/lib/format";

const auditLabels: Record<string, string> = {
  "report.created": "Report drafted",
  "report.published": "Report published",
  "report.updated": "Report amended",
};

function StatusBadge({ status }: { status: MonitoringReport["status"] }) {
  const styles =
    status === "PUBLISHED" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles}`}>
      {status === "PUBLISHED" ? "Published" : "Draft"}
    </span>
  );
}

export function ReportsSection({
  dealId,
  onChanged,
}: {
  dealId: number;
  onChanged?: () => void;
}) {
  const { user } = useAuth();
  const base = user ? portalBase(user.role) : "/prudent";
  const canManage = user?.role === "PRUDENT";

  const [reports, setReports] = useState<MonitoringReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [publishingId, setPublishingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  function load() {
    api
      .get<{ reports: MonitoringReport[] }>(`${base}/transactions/${dealId}/reports`)
      .then((r) => setReports(r.reports))
      .catch(() => setReports([]))
      .finally(() => setLoading(false));
  }
  useEffect(load, [base, dealId]);

  async function publish(reportId: number) {
    setPublishingId(reportId);
    try {
      await api.post(`${base}/transactions/${dealId}/reports/${reportId}/publish`);
      load();
      onChanged?.(); // Published volume changes the deal's metrics.
    } finally {
      setPublishingId(null);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Monitoring reports</h2>
        {canManage && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
          >
            {showForm ? "Cancel" : "New report"}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <ReportForm
          base={base}
          dealId={dealId}
          onCreated={() => {
            setShowForm(false);
            load();
          }}
        />
      )}

      {loading ? (
        <p className="mt-3 text-sm text-slate-400">Loading…</p>
      ) : reports.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No reports yet.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {reports.map((r) => (
            <li key={r.id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">{r.title}</span>
                  <StatusBadge status={r.status} />
                </div>
                <div className="flex items-center gap-3">
                  {canManage && r.status === "DRAFT" && (
                    <button
                      onClick={() => publish(r.id)}
                      disabled={publishingId === r.id}
                      className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {publishingId === r.id ? "Publishing…" : "Publish"}
                    </button>
                  )}
                  {canManage && (
                    <button
                      onClick={() => setEditingId((cur) => (cur === r.id ? null : r.id))}
                      className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-100"
                    >
                      {editingId === r.id ? "Close" : "Amend"}
                    </button>
                  )}
                  <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                </div>
              </div>
              {r.observations && <p className="mt-2 text-sm text-slate-600">{r.observations}</p>}
              {r.findings && (
                <p className="mt-1 text-sm text-slate-600">
                  <span className="font-medium">Findings:</span> {r.findings}
                </p>
              )}
              {r.reportedActualVolume !== null && (
                <p className="mt-1 text-sm text-slate-600">
                  <span className="font-medium">Reported volume:</span> {r.reportedActualVolume}
                </p>
              )}

              {r.evidence.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Evidence</p>
                  <ul className="mt-1 space-y-1">
                    {r.evidence.map((e) => (
                      <li key={e.id}>
                        <a
                          href={assetUrl(e.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm text-blue-600 hover:underline"
                        >
                          {e.filename}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {r.audit.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">History</p>
                  <ul className="mt-1 space-y-0.5">
                    {r.audit.map((a, i) => (
                      <li key={i} className="text-xs text-slate-500">
                        {auditLabels[a.event] ?? a.event}
                        {a.whodunnit ? ` · ${a.whodunnit}` : ""} · {formatDate(a.createdAt)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {canManage && editingId === r.id && (
                <ReportEditForm
                  base={base}
                  dealId={dealId}
                  report={r}
                  onSaved={() => {
                    setEditingId(null);
                    load();
                    onChanged?.(); // Amending a published volume changes the deal's metrics.
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReportEditForm({
  base,
  dealId,
  report,
  onSaved,
}: {
  base: string;
  dealId: number;
  report: MonitoringReport;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(report.title);
  const [observations, setObservations] = useState(report.observations ?? "");
  const [findings, setFindings] = useState(report.findings ?? "");
  const [reportedActualVolume, setReportedActualVolume] = useState(
    report.reportedActualVolume !== null ? String(report.reportedActualVolume) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const field =
    "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.patch(`${base}/transactions/${dealId}/reports/${report.id}`, {
        title,
        observations: observations || null,
        findings: findings || null,
        reportedActualVolume: reportedActualVolume.trim() === "" ? null : Number(reportedActualVolume),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not amend report");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {report.status === "PUBLISHED" && (
        <p className="text-xs text-slate-500">
          This report is published. Changing the reported volume will update the transaction's
          verified metrics and re-run risk detection. The amendment is recorded in the report
          history.
        </p>
      )}
      <div>
        <label className="block text-sm font-medium text-slate-700">Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} required />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Observations</label>
        <textarea value={observations} onChange={(e) => setObservations(e.target.value)} rows={2} className={field} />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Findings</label>
        <textarea value={findings} onChange={(e) => setFindings(e.target.value)} rows={2} className={field} />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Reported volume</label>
        <input
          type="number"
          step="any"
          value={reportedActualVolume}
          onChange={(e) => setReportedActualVolume(e.target.value)}
          className={field}
        />
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? "Saving…" : "Save amendment"}
      </button>
    </form>
  );
}

function ReportForm({
  base,
  dealId,
  onCreated,
}: {
  base: string;
  dealId: number;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [observations, setObservations] = useState("");
  const [findings, setFindings] = useState("");
  const [reportedActualVolume, setReportedActualVolume] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("title", title);
      form.append("observations", observations);
      form.append("findings", findings);
      if (reportedActualVolume) form.append("reportedActualVolume", reportedActualVolume);
      for (const f of fileRef.current?.files ?? []) form.append("evidence", f);
      await api.postForm(`${base}/transactions/${dealId}/reports`, form);
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save report");
    } finally {
      setSubmitting(false);
    }
  }

  const field = "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div>
        <label className="block text-sm font-medium text-slate-700">Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} required />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Observations</label>
        <textarea value={observations} onChange={(e) => setObservations(e.target.value)} rows={2} className={field} />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Findings</label>
        <textarea value={findings} onChange={(e) => setFindings(e.target.value)} rows={2} className={field} />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Reported volume (optional)</label>
        <input
          type="number"
          step="any"
          value={reportedActualVolume}
          onChange={(e) => setReportedActualVolume(e.target.value)}
          className={field}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700">Evidence files</label>
        <input ref={fileRef} type="file" multiple className="mt-1 block w-full text-sm text-slate-600" />
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? "Saving…" : "Save draft report"}
      </button>
    </form>
  );
}
