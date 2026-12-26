import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import { portalBase, type Transaction } from "@/types";
import { formatNaira, formatDate, titleCase } from "@/lib/format";
import { ReportsSection } from "@/components/ReportsSection";
import { RiskAlertsSection } from "@/components/RiskAlertsSection";
import { RecommendationsSection } from "@/components/RecommendationsSection";
import { RepaymentsSection } from "@/components/RepaymentsSection";
import { MilestonesSection } from "@/components/MilestonesSection";
import { DealEconomics } from "@/components/DealEconomics";
import { MarketPriceCard } from "@/components/MarketPriceCard";
import { PriceHistoryChart } from "@/components/PriceHistoryChart";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function TransactionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [t, setT] = useState<Transaction | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTransaction = useCallback(() => {
    if (!user) return;
    api
      .get<{ transaction: Transaction }>(`${portalBase(user.role)}/transactions/${id}`)
      .then((r) => setT(r.transaction))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Error"));
  }, [user, id]);

  useEffect(loadTransaction, [loadTransaction]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!t) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/transactions" className="text-sm text-slate-500 hover:text-slate-900">
          ← All transactions
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="text-2xl font-bold">{t.reference}</h1>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {titleCase(t.status)}
          </span>
          {t.procurementShortfall && (
            <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
              Procurement shortfall
            </span>
          )}
          {user?.role === "PRUDENT" && (
            <Link
              to={`/transactions/${t.id}/edit`}
              className="ml-auto rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
            >
              Edit
            </Link>
          )}
        </div>
        <p className="mt-1 text-slate-500">
          {t.investee.name} · {t.commodity}
          {t.commercialActivity ? ` · ${t.commercialActivity}` : ""} · Investor: {t.investor.name}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Metric label="Capital deployed" value={formatNaira(t.capitalDeployed)} />
        <Metric label="Principal repaid" value={formatNaira(t.principalRepaid)} />
        <Metric label="Outstanding exposure" value={formatNaira(t.outstandingExposure)} />
        <Metric
          label="Procurement deviation"
          value={t.procurementDeviation === null ? "-" : `${t.procurementDeviation}%`}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-700">Procurement</h2>
        <dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 text-sm md:grid-cols-3">
          <div><dt className="text-slate-500">Expected volume</dt><dd>{t.expectedProcurementVolume ?? "-"} {t.unit}</dd></div>
          <div><dt className="text-slate-500">Verified volume</dt><dd>{t.actualProcurementVolume ?? "-"} {t.unit}</dd></div>
          <div><dt className="text-slate-500">Deviation threshold</dt><dd>{t.deviationThreshold}%</dd></div>
          <div><dt className="text-slate-500">Started</dt><dd>{formatDate(t.startedOn)}</dd></div>
          <div><dt className="text-slate-500">Expected completion</dt><dd>{formatDate(t.expectedCompletionOn)}</dd></div>
        </dl>
      </div>

      <DealEconomics
        economics={t.economics}
        marketPrice={t.marketPrice}
        unit={t.unit}
        commodity={t.commodity}
      />

      <MilestonesSection dealId={t.id} milestones={t.milestones} onChanged={loadTransaction} />

      <MarketPriceCard commodity={t.commodity} price={t.marketPrice} />

      <PriceHistoryChart dealId={t.id} />

      <RepaymentsSection
        dealId={t.id}
        repayments={t.repayments}
        outstanding={t.outstandingExposure}
        onChanged={loadTransaction}
      />

      <RiskAlertsSection alerts={t.riskAlerts} />

      <RecommendationsSection
        dealId={t.id}
        recommendations={t.recommendations}
        alerts={t.riskAlerts}
        onChanged={loadTransaction}
      />

      <ReportsSection dealId={t.id} onChanged={loadTransaction} />
    </div>
  );
}
