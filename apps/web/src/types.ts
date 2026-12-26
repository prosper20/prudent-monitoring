export type Role = "PRUDENT" | "INVESTOR" | "INVESTEE";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  investorId: number | null;
  investeeId: number | null;
}

export interface Party {
  id: number;
  name: string;
}

export interface Milestone {
  id: number;
  name: string;
  targetDate: string | null;
  status: "PENDING" | "IN_PROGRESS" | "ACHIEVED" | "MISSED";
}

export interface RiskAlert {
  id: number;
  category: string;
  title: string;
  description: string | null;
  severity: "LOW" | "MEDIUM" | "HIGH";
  source: "AUTOMATED" | "MANUAL";
  status: "OPEN" | "RESOLVED";
  resolvedAt: string | null;
  createdAt: string;
}

export interface Recommendation {
  id: number;
  body: string;
  createdBy: string | null;
  riskAlertId: number | null;
  createdAt: string;
}

export interface Repayment {
  id: number;
  amount: number;
  recordedOn: string;
  note: string | null;
}

export interface MarketPrice {
  price: number;
  currency: string;
  unit: string;
  source: string;
  simulated: boolean;
  stale: boolean;
  change24hPercent: number | null;
  fetchedAt: string;
}

export interface Transaction {
  id: number;
  reference: string;
  commodity: string;
  commoditySlug: string;
  marketPrice: MarketPrice | null;
  commercialActivity: string | null;
  unit: string;
  status: "ACTIVE" | "COMPLETED" | "DEFAULTED";
  capitalDeployed: number;
  principalRepaid: number;
  outstandingExposure: number;
  expectedProcurementVolume: number | null;
  actualProcurementVolume: number | null;
  deviationThreshold: number;
  procurementDeviation: number | null;
  procurementShortfall: boolean;
  procurementPrice: number | null;
  projectedSellingPrice: number | null;
  economics: {
    procurementPrice: number | null;
    projectedSellingPrice: number | null;
    unitMargin: number | null;
    grossProfit: number | null;
    marginPercent: number | null;
  };
  startedOn: string | null;
  expectedCompletionOn: string | null;
  investor: Party;
  investee: Party;
  milestones: Milestone[];
  riskAlerts: RiskAlert[];
  recommendations: Recommendation[];
  repayments: Repayment[];
}

export interface Evidence {
  id: number;
  filename: string;
  url: string;
  contentType: string | null;
  byteSize: number | null;
}

export interface AuditEntry {
  event: string;
  whodunnit: string | null;
  createdAt: string;
}

export interface MonitoringReport {
  id: number;
  dealId: number;
  title: string;
  observations: string | null;
  findings: string | null;
  status: "DRAFT" | "PUBLISHED";
  reportedActualVolume: number | null;
  publishedAt: string | null;
  verifiedBy: string | null;
  createdAt: string;
  evidence: Evidence[];
  audit: AuditEntry[];
}

export interface DashboardTotals {
  dealCount: number;
  activeCount: number;
  completedCount: number;
  capitalDeployed: number;
  principalRepaid: number;
  outstandingExposure: number;
  openAlerts: number;
}

export interface DashboardDeal {
  id: number;
  reference: string;
  investor: string;
  investee: string;
  commodity: string;
  status: "ACTIVE" | "COMPLETED" | "DEFAULTED";
  outstandingExposure: number;
  procurementShortfall: boolean;
}

export interface InvestorAccess {
  investor: string;
  transactions: string[];
}

export interface PartyRollup {
  name: string;
  dealCount: number;
  outstandingExposure: number;
  openAlerts: number;
}

export interface DashboardSummary {
  totals: DashboardTotals;
  deals: DashboardDeal[];
  openAlerts: { dealId: number; dealReference: string; title: string; severity: string; createdAt: string }[];
  recentReports: { dealId: number; dealReference: string; title: string; publishedAt: string | null }[];
  investorAccess?: InvestorAccess[];
  byInvestor?: PartyRollup[];
  byInvestee?: PartyRollup[];
}

// Base API path for the signed-in user's portal.
export function portalBase(role: Role): string {
  return role === "PRUDENT" ? "/prudent" : role === "INVESTOR" ? "/investor" : "/investee";
}
