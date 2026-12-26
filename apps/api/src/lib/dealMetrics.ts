import type { Prisma } from "@prisma/client";

// Dynamic financial/operational metrics -
// these are always derived from the underlying records, never stored.

type DecimalLike = Prisma.Decimal | number | string | null | undefined;

function num(value: DecimalLike): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface RepaymentLike {
  amount: DecimalLike;
}

export interface DealLike {
  capitalDeployed: DecimalLike;
  expectedProcurementVolume: DecimalLike;
  actualProcurementVolume: DecimalLike;
  deviationThreshold: DecimalLike;
  procurementPrice?: DecimalLike;
  projectedSellingPrice?: DecimalLike;
  repayments?: RepaymentLike[];
}

export function principalRepaid(deal: DealLike): number {
  return (deal.repayments ?? []).reduce((sum, r) => sum + num(r.amount), 0);
}

export function outstandingExposure(deal: DealLike): number {
  return num(deal.capitalDeployed) - principalRepaid(deal);
}

// Percentage shortfall of verified volume against expected volume (null when
// there is nothing to compare).
export function procurementDeviation(deal: DealLike): number | null {
  const expected = num(deal.expectedProcurementVolume);
  if (expected === 0 || deal.actualProcurementVolume === null || deal.actualProcurementVolume === undefined) {
    return null;
  }
  const actual = num(deal.actualProcurementVolume);
  return round2(((expected - actual) / expected) * 100);
}

export function procurementShortfall(deal: DealLike): boolean {
  const deviation = procurementDeviation(deal);
  return deviation !== null && deviation > num(deal.deviationThreshold);
}

// Pure decision for the automated procurement-deviation risk engine. Kept
// separate from the persistence so it can be unit-tested without a database.
export interface ProcurementRisk {
  shouldAlert: boolean;
  deviation: number;
  severity: "MEDIUM" | "HIGH";
}

export function procurementRisk(deal: DealLike): ProcurementRisk {
  const deviation = procurementDeviation(deal) ?? 0;
  const threshold = num(deal.deviationThreshold);
  // Severity escalates to HIGH once the shortfall is at least twice the threshold.
  const severity = deviation >= threshold * 2 ? "HIGH" : "MEDIUM";
  return { shouldAlert: procurementShortfall(deal), deviation, severity };
}

// --- Transaction economics (desirable: profitability and margins) ---
// Computed from the deal's own procurement vs projected selling price, so they
// stay internally consistent regardless of the currency the figures are in.

export function projectedUnitMargin(deal: DealLike): number | null {
  if (deal.procurementPrice == null || deal.projectedSellingPrice == null) return null;
  return round2(num(deal.projectedSellingPrice) - num(deal.procurementPrice));
}

export function projectedGrossProfit(deal: DealLike): number | null {
  const margin = projectedUnitMargin(deal);
  const volume = num(deal.expectedProcurementVolume);
  if (margin === null || volume === 0) return null;
  return round2(margin * volume);
}

export function projectedMarginPercent(deal: DealLike): number | null {
  const margin = projectedUnitMargin(deal);
  const cost = num(deal.procurementPrice);
  if (margin === null || cost === 0) return null;
  return round2((margin / cost) * 100);
}
