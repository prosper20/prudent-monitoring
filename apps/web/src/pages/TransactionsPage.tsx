import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import { portalBase, type Transaction } from "@/types";
import { formatNaira, titleCase } from "@/lib/format";

export default function TransactionsPage() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    api
      .get<{ transactions: Transaction[] }>(`${portalBase(user.role)}/transactions`)
      .then((r) => setTransactions(r.transactions))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <p className="text-slate-500">Loading transactions…</p>;

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.role === "PRUDENT"
              ? "All monitored transactions."
              : "Transactions shared with you."}
          </p>
        </div>
        {user?.role === "PRUDENT" && (
          <Link
            to="/transactions/new"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            New transaction
          </Link>
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Investee</th>
              <th className="px-4 py-3">Commodity</th>
              <th className="px-4 py-3 text-right">Capital</th>
              <th className="px-4 py-3 text-right">Outstanding</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {transactions.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/transactions/${t.id}`} className="font-medium text-slate-900 hover:underline">
                    {t.reference}
                  </Link>
                  {t.procurementShortfall && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                      Risk
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">{t.investee.name}</td>
                <td className="px-4 py-3">{t.commodity}</td>
                <td className="px-4 py-3 text-right">{formatNaira(t.capitalDeployed)}</td>
                <td className="px-4 py-3 text-right">{formatNaira(t.outstandingExposure)}</td>
                <td className="px-4 py-3">{titleCase(t.status)}</td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No transactions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
