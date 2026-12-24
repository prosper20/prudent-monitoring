import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import type { Recommendation, RiskAlert } from "@/types";
import { formatDate } from "@/lib/format";

export function RecommendationsSection({
  dealId,
  recommendations,
  alerts,
  onChanged,
}: {
  dealId: number;
  recommendations: Recommendation[];
  alerts: RiskAlert[];
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const canManage = user?.role === "PRUDENT";
  const [showForm, setShowForm] = useState(false);
  const [body, setBody] = useState("");
  const [riskAlertId, setRiskAlertId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const openAlerts = alerts.filter((a) => a.status === "OPEN");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post(`/prudent/transactions/${dealId}/recommendations`, {
        body,
        riskAlertId: riskAlertId ? Number(riskAlertId) : null,
      });
      setBody("");
      setRiskAlertId("");
      setShowForm(false);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save recommendation");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Risk mitigation recommendations</h2>
        {canManage && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
          >
            {showForm ? "Cancel" : "New recommendation"}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-slate-700">Recommendation</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              required
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
          {openAlerts.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700">Link to risk alert (optional)</label>
              <select
                value={riskAlertId}
                onChange={(e) => setRiskAlertId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
              >
                <option value="">None</option>
                {openAlerts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Save recommendation"}
          </button>
        </form>
      )}

      {recommendations.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No recommendations yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {recommendations.map((r) => {
            const alert = alerts.find((a) => a.id === r.riskAlertId);
            return (
              <li key={r.id} className="rounded-lg border border-slate-200 p-4">
                <p className="text-sm text-slate-800">{r.body}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {r.createdBy ?? "Prudent"} · {formatDate(r.createdAt)}
                  {alert ? ` · re: ${alert.title}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
