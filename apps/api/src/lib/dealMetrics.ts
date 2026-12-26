import type { Prisma } from "@prisma/client";

// Dynamic financial/operational metrics. Ported from the Rails `Deal` model -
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
