import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import type { Milestone } from "@/types";
import { formatDate, titleCase } from "@/lib/format";

const STATUSES = ["PENDING", "IN_PROGRESS", "ACHIEVED", "MISSED"] as const;
type Status = (typeof STATUSES)[number];

const badgeStyle: Record<string, string> = {
  PENDING: "bg-slate-100 text-slate-600",
  IN_PROGRESS: "bg-amber-100 text-amber-700",
  ACHIEVED: "bg-emerald-100 text-emerald-700",
  MISSED: "bg-red-100 text-red-700",
};

const field =
  "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";

export function MilestonesSection({
  dealId,
  milestones,
  onChanged,
}: {
  dealId: number;
  milestones: Milestone[];
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const canManage = user?.role === "PRUDENT";
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState<Status>("PENDING");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function changeStatus(m: Milestone, next: string) {
    setBusyId(m.id);
    setError(null);
    try {
      await api.patch(`/prudent/transactions/${dealId}/milestones/${m.id}`, { status: next });
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update milestone");
    } finally {
      setBusyId(null);
    }
  }

  async function addMilestone(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post(`/prudent/transactions/${dealId}/milestones`, {
        name,
        targetDate: targetDate || null,
        status,
      });
      setName("");
      setTargetDate("");
      setStatus("PENDING");
      setShowForm(false);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not add milestone");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Milestones</h2>
        {canManage && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
          >
            {showForm ? "Cancel" : "Add milestone"}
          </button>
        )}
      </div>

      {error && <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {showForm && canManage && (
        <form
          onSubmit={addMilestone}
          className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-500">Milestone name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Procurement complete"
              className={field}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">Target date</label>
            <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={field} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className={field}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "Adding…" : "Add milestone"}
            </button>
          </div>
        </form>
      )}

      {milestones.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">No milestones recorded.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {milestones.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-800">{m.name}</span>
              <span className="flex items-center gap-3 text-slate-500">
                <span>{formatDate(m.targetDate)}</span>
                {canManage ? (
                  <select
                    value={m.status}
                    disabled={busyId === m.id}
                    onChange={(e) => changeStatus(m, e.target.value)}
                    className="rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-slate-500 focus:outline-none disabled:opacity-50"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {titleCase(s)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badgeStyle[m.status]}`}>
                    {titleCase(m.status)}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
