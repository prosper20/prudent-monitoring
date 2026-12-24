import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import type { Repayment } from "@/types";
import { formatDate, formatNaira } from "@/lib/format";

export function RepaymentsSection({
  dealId,
  repayments,
  outstanding,
  onChanged,
}: {
  dealId: number;
  repayments: Repayment[];
  outstanding: number;
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const canManage = user?.role === "PRUDENT";
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [recordedOn, setRecordedOn] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post(`/prudent/transactions/${dealId}/repayments`, {
        amount: Number(amount),
        recordedOn: recordedOn || null,
        note: note || null,
      });
      setAmount("");
      setRecordedOn("");
      setNote("");
      setShowForm(false);
      onChanged(); // Outstanding exposure (and possibly status) change.
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not record repayment");
    } finally {
      setSubmitting(false);
    }
  }

  const field = "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Repayments</h2>
        {canManage && outstanding > 0 && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
          >
            {showForm ? "Cancel" : "Record repayment"}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <p className="text-xs text-slate-500">Outstanding exposure: {formatNaira(outstanding)}</p>
          <div>
            <label className="block text-sm font-medium text-slate-700">Amount (₦)</label>
            <input type="number" step="any" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Date (optional)</label>
            <input type="date" value={recordedOn} onChange={(e) => setRecordedOn(e.target.value)} className={field} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Note (optional)</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={field} />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Saving…" : "Record repayment"}
          </button>
        </form>
      )}

      {repayments.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No repayments recorded.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {repayments.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2 text-sm">
              <span className="font-medium text-slate-900">{formatNaira(r.amount)}</span>
              <span className="flex items-center gap-3 text-slate-500">
                {r.note && <span className="hidden sm:inline">{r.note}</span>}
                <span>{formatDate(r.recordedOn)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
