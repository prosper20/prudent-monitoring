import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import { portalBase, type DashboardSummary } from "@/types";
import { PortfolioDashboard } from "@/components/PortfolioDashboard";
import { InvestorAccessList } from "@/components/InvestorAccessList";

const copy: Record<string, { title: string; subtitle: string }> = {
  INVESTOR: { title: "Portfolio dashboard", subtitle: "Your financed transactions at a glance." },
  INVESTEE: { title: "Business dashboard", subtitle: "Your financing and monitoring status." },
  PRUDENT: { title: "Monitoring dashboard", subtitle: "All transactions under monitoring." },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    api
      .get<DashboardSummary>(`${portalBase(user.role)}/`)
      .then(setSummary)
      .finally(() => setLoading(false));
  }, [user]);

  // The Prudent dashboard arrives in the next slice.
  if (user && user.role === "PRUDENT") return <Navigate to="/transactions" replace />;

  if (loading || !summary) return <p className="text-slate-500">Loading dashboard…</p>;

  const c = copy[user!.role];
  return (
    <PortfolioDashboard title={c.title} subtitle={c.subtitle} summary={summary}>
      {user!.role === "INVESTEE" && summary.investorAccess && (
        <InvestorAccessList access={summary.investorAccess} />
      )}
    </PortfolioDashboard>
  );
}
