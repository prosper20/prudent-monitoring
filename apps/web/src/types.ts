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

export interface Transaction {
  id: number;
  reference: string;
  commodity: string;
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
  startedOn: string | null;
  expectedCompletionOn: string | null;
  investor: Party;
  investee: Party;
  milestones: Milestone[];
}

// Base API path for the signed-in user's portal.
export function portalBase(role: Role): string {
  return role === "PRUDENT" ? "/prudent" : role === "INVESTOR" ? "/investor" : "/investee";
}
