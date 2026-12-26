import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import type { Transaction } from "@/types";

const field =
  "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";
const label = "block text-sm font-medium text-slate-700";

interface FormState {
  reference: string;
  commodity: string;
  commercialActivity: string;
  unit: string;
  capitalDeployed: string;
  deviationThreshold: string;
  expectedProcurementVolume: string;
  actualProcurementVolume: string;
  procurementPrice: string;
  projectedSellingPrice: string;
  startedOn: string;
  expectedCompletionOn: string;
}

const s = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : String(v));
const dateVal = (v: string | null) => (v ? v.slice(0, 10) : "");

export default function EditTransactionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<{ transaction: Transaction }>(`/prudent/transactions/${id}`)
      .then(({ transaction: t }) =>
        setForm({
          reference: t.reference,
          commodity: t.commodity,
          commercialActivity: t.commercialActivity ?? "",
          unit: t.unit,
          capitalDeployed: s(t.capitalDeployed),
          deviationThreshold: s(t.deviationThreshold),
          expectedProcurementVolume: s(t.expectedProcurementVolume),
          actualProcurementVolume: s(t.actualProcurementVolume),
          procurementPrice: s(t.procurementPrice),
          projectedSellingPrice: s(t.projectedSellingPrice),
          startedOn: dateVal(t.startedOn),
          expectedCompletionOn: dateVal(t.expectedCompletionOn),
        }),
      )
      .catch((e) => setError(e instanceof ApiError ? e.message : "Error"));
  }, [id]);

  if (user && user.role !== "PRUDENT")
    return <p className="text-red-600">Only Prudent can edit transactions.</p>;
  if (error && !form) return <p className="text-red-600">{error}</p>;
  if (!form) return <p className="text-slate-500">Loading…</p>;

  const set =
    (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f!, [k]: e.target.value }));
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  const errFor = (name: string) =>
    fieldErrors[name] ? <p className="mt-1 text-xs text-red-600">{fieldErrors[name]}</p> : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      await api.patch(`/prudent/transactions/${id}`, {
        reference: form!.reference,
        commodity: form!.commodity,
        commercialActivity: form!.commercialActivity || null,
        unit: form!.unit || "metric tonnes",
        capitalDeployed: num(form!.capitalDeployed) ?? 0,
        deviationThreshold: num(form!.deviationThreshold) ?? 10,
        expectedProcurementVolume: num(form!.expectedProcurementVolume),
        actualProcurementVolume: num(form!.actualProcurementVolume),
        procurementPrice: num(form!.procurementPrice),
        projectedSellingPrice: num(form!.projectedSellingPrice),
        startedOn: form!.startedOn || null,
        expectedCompletionOn: form!.expectedCompletionOn || null,
      });
      navigate(`/transactions/${id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const fe = (err.details as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors;
        if (fe) setFieldErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
      }
      setError(err instanceof ApiError ? err.message : "Could not update transaction");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold">Edit transaction</h1>
      <p className="mt-1 text-sm text-slate-500">Update the monitored transaction's details.</p>

      {error && (
        <div className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-6">
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div>
            <label className={label}>Reference</label>
            <input value={form.reference} onChange={set("reference")} className={field} />
            {errFor("reference")}
          </div>
          <div>
            <label className={label}>Commodity</label>
            <input value={form.commodity} onChange={set("commodity")} className={field} />
          </div>
          <div>
            <label className={label}>Commercial activity</label>
            <input value={form.commercialActivity} onChange={set("commercialActivity")} className={field} />
          </div>
          <div>
            <label className={label}>Unit</label>
            <input value={form.unit} onChange={set("unit")} className={field} />
          </div>
        </div>

        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div>
            <label className={label}>Capital deployed (₦)</label>
            <input type="number" step="any" value={form.capitalDeployed} onChange={set("capitalDeployed")} className={field} />
          </div>
          <div>
            <label className={label}>Deviation threshold (%)</label>
            <input type="number" step="any" value={form.deviationThreshold} onChange={set("deviationThreshold")} className={field} />
          </div>
          <div>
            <label className={label}>Expected procurement volume</label>
            <input type="number" step="any" value={form.expectedProcurementVolume} onChange={set("expectedProcurementVolume")} className={field} />
          </div>
          <div>
            <label className={label}>Actual procurement volume</label>
            <input type="number" step="any" value={form.actualProcurementVolume} onChange={set("actualProcurementVolume")} className={field} />
          </div>
          <div>
            <label className={label}>Procurement price</label>
            <input type="number" step="any" value={form.procurementPrice} onChange={set("procurementPrice")} className={field} />
          </div>
          <div>
            <label className={label}>Projected selling price</label>
            <input type="number" step="any" value={form.projectedSellingPrice} onChange={set("projectedSellingPrice")} className={field} />
          </div>
          <div>
            <label className={label}>Started on</label>
            <input type="date" value={form.startedOn} onChange={set("startedOn")} className={field} />
          </div>
          <div>
            <label className={label}>Expected completion</label>
            <input type="date" value={form.expectedCompletionOn} onChange={set("expectedCompletionOn")} className={field} />
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/transactions/${id}`)}
            className="rounded-md border border-slate-300 px-5 py-2 text-sm font-medium hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
