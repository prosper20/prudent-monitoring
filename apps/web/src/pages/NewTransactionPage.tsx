import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import type { Transaction } from "@/types";

interface Party {
  id: number;
  name: string;
}

const schema = z.object({
  investorId: z.string().min(1, "Select an investor"),
  investeeId: z.string().min(1, "Select an investee"),
  reference: z.string().min(1, "Reference is required"),
  commodity: z.string().min(1, "Commodity is required"),
  commercialActivity: z.string().optional(),
  unit: z.string().optional(),
  capitalDeployed: z.string().optional(),
  expectedProcurementVolume: z.string().optional(),
  actualProcurementVolume: z.string().optional(),
  deviationThreshold: z.string().optional(),
  procurementPrice: z.string().optional(),
  projectedSellingPrice: z.string().optional(),
  startedOn: z.string().optional(),
  expectedCompletionOn: z.string().optional(),
  milestones: z.array(z.object({ name: z.string().optional(), targetDate: z.string().optional() })),
});

type FormValues = z.infer<typeof schema>;

const field = "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";
const label = "block text-sm font-medium text-slate-700";

// Inline onboarding for a new investor/investee without leaving the form.
function PartyCreator({
  kind,
  onCreated,
}: {
  kind: "investor" | "investee";
  onCreated: (party: Party) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    if (!name.trim()) return;
    setSaving(true);
    setErr(null);
    try {
      const path = kind === "investor" ? "/prudent/parties/investors" : "/prudent/parties/investees";
      const res = await api.post<{ investor?: Party; investee?: Party }>(path, {
        name,
        contactEmail: email || null,
      });
      const created = res.investor ?? res.investee;
      if (created) onCreated(created);
      setOpen(false);
      setName("");
      setEmail("");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not create");
    } finally {
      setSaving(false);
    }
  }

  const mini =
    "w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none";

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-900"
      >
        + New {kind}
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
      {err && <p className="text-xs text-red-600">{err}</p>}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void save();
          }
        }}
        placeholder={`${kind === "investor" ? "Investor" : "Investee"} name`}
        className={mini}
      />
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void save();
          }
        }}
        placeholder="Contact email (optional)"
        className={mini}
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={saving || !name.trim()}
          onClick={save}
          className="rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md border border-slate-300 px-3 py-1 text-xs hover:bg-slate-100"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function NewTransactionPage() {
  const navigate = useNavigate();
  const [parties, setParties] = useState<{ investors: Party[]; investees: Party[] }>({
    investors: [],
    investees: [],
  });
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      unit: "metric tonnes",
      deviationThreshold: "10",
      milestones: [{ name: "", targetDate: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "milestones" });

  useEffect(() => {
    api.get<{ investors: Party[]; investees: Party[] }>("/prudent/parties").then(setParties);
  }, []);

  async function onSubmit(values: FormValues) {
    setFormError(null);
    const num = (v?: string) => (v && v.trim() !== "" ? Number(v) : undefined);
    const payload = {
      investorId: Number(values.investorId),
      investeeId: Number(values.investeeId),
      reference: values.reference,
      commodity: values.commodity,
      commercialActivity: values.commercialActivity || null,
      unit: values.unit || "metric tonnes",
      capitalDeployed: num(values.capitalDeployed),
      expectedProcurementVolume: num(values.expectedProcurementVolume),
      actualProcurementVolume: num(values.actualProcurementVolume),
      deviationThreshold: num(values.deviationThreshold),
      procurementPrice: num(values.procurementPrice),
      projectedSellingPrice: num(values.projectedSellingPrice),
      startedOn: values.startedOn || null,
      expectedCompletionOn: values.expectedCompletionOn || null,
      milestones: values.milestones.filter((m) => (m.name ?? "").trim() !== ""),
    };

    try {
      const { transaction } = await api.post<{ transaction: Transaction }>(
        "/prudent/transactions",
        payload,
      );
      navigate(`/transactions/${transaction.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const fieldErrors = (err.details as { fieldErrors?: Record<string, string[]> } | undefined)
          ?.fieldErrors;
        if (fieldErrors) {
          for (const [key, msgs] of Object.entries(fieldErrors)) {
            setError(key as keyof FormValues, { message: msgs[0] });
          }
        }
        setFormError(err.message);
      } else {
        setFormError(err instanceof ApiError ? err.message : "Could not create transaction");
      }
    }
  }

  const errFor = (name: keyof FormValues) => {
    const msg = errors[name]?.message as string | undefined;
    return msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null;
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold">New transaction</h1>
      <p className="mt-1 text-sm text-slate-500">Register a monitored financing transaction.</p>

      {formError && (
        <div className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-6">
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div>
            <label className={label}>Investor</label>
            <select {...register("investorId")} className={field}>
              <option value="">Select investor…</option>
              {parties.investors.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {errFor("investorId")}
            <PartyCreator
              kind="investor"
              onCreated={(p) => {
                setParties((prev) => ({ ...prev, investors: [...prev.investors, p] }));
                setValue("investorId", String(p.id), { shouldValidate: true });
              }}
            />
          </div>
          <div>
            <label className={label}>Investee</label>
            <select {...register("investeeId")} className={field}>
              <option value="">Select investee…</option>
              {parties.investees.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {errFor("investeeId")}
            <PartyCreator
              kind="investee"
              onCreated={(p) => {
                setParties((prev) => ({ ...prev, investees: [...prev.investees, p] }));
                setValue("investeeId", String(p.id), { shouldValidate: true });
              }}
            />
          </div>
          <div>
            <label className={label}>Reference</label>
            <input {...register("reference")} className={field} placeholder="PM-2026-004" />
            {errFor("reference")}
          </div>
          <div>
            <label className={label}>Commodity</label>
            <input {...register("commodity")} className={field} placeholder="Sesame" />
            {errFor("commodity")}
          </div>
          <div>
            <label className={label}>Commercial activity</label>
            <input {...register("commercialActivity")} className={field} />
          </div>
          <div>
            <label className={label}>Unit</label>
            <input {...register("unit")} className={field} />
          </div>
        </div>

        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div>
            <label className={label}>Capital deployed (₦)</label>
            <input type="number" step="any" {...register("capitalDeployed")} className={field} />
          </div>
          <div>
            <label className={label}>Deviation threshold (%)</label>
            <input type="number" step="any" {...register("deviationThreshold")} className={field} />
          </div>
          <div>
            <label className={label}>Expected procurement volume</label>
            <input type="number" step="any" {...register("expectedProcurementVolume")} className={field} />
          </div>
          <div>
            <label className={label}>Actual procurement volume</label>
            <input type="number" step="any" {...register("actualProcurementVolume")} className={field} />
          </div>
          <div>
            <label className={label}>Procurement price</label>
            <input type="number" step="any" {...register("procurementPrice")} className={field} />
          </div>
          <div>
            <label className={label}>Projected selling price</label>
            <input type="number" step="any" {...register("projectedSellingPrice")} className={field} />
          </div>
          <div>
            <label className={label}>Started on</label>
            <input type="date" {...register("startedOn")} className={field} />
          </div>
          <div>
            <label className={label}>Expected completion</label>
            <input type="date" {...register("expectedCompletionOn")} className={field} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Milestones</h2>
            <button
              type="button"
              onClick={() => append({ name: "", targetDate: "" })}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
            >
              Add milestone
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {fields.map((f, i) => (
              <div key={f.id} className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-500">Milestone name</label>
                  <input
                    type="text"
                    {...register(`milestones.${i}.name`)}
                    placeholder="e.g. Procurement complete"
                    className={field}
                  />
                </div>
                <div className="w-44">
                  <label className="block text-xs font-medium text-slate-500">Target date</label>
                  <input
                    type="date"
                    {...register(`milestones.${i}.targetDate`)}
                    className={field}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="rounded-md px-2 py-2 text-sm text-slate-400 hover:text-red-600"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSubmitting ? "Creating…" : "Create transaction"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/transactions")}
            className="rounded-md border border-slate-300 px-5 py-2 text-sm font-medium hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
