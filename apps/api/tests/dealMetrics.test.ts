import { describe, expect, it } from "vitest";
import {
  outstandingExposure,
  principalRepaid,
  procurementDeviation,
  procurementShortfall,
  type DealLike,
} from "../src/lib/dealMetrics.js";

// Mirrors the Rails deal_test: dynamic metrics computed on read, never stored.
function deal(overrides: Partial<DealLike> = {}): DealLike {
  return {
    capitalDeployed: 100_000_000,
    expectedProcurementVolume: 100,
    actualProcurementVolume: 80,
    deviationThreshold: 10,
    repayments: [{ amount: 20_000_000 }],
    ...overrides,
  };
}

describe("deal metrics", () => {
  it("sums principal repaid across repayments", () => {
    expect(principalRepaid(deal({ repayments: [{ amount: 20_000_000 }, { amount: 5_000_000 }] }))).toBe(
      25_000_000,
    );
  });

  it("treats no repayments as zero repaid", () => {
    expect(principalRepaid(deal({ repayments: [] }))).toBe(0);
  });

  it("computes outstanding exposure as capital minus repaid", () => {
    expect(outstandingExposure(deal())).toBe(80_000_000);
  });

  it("computes procurement deviation as a rounded percentage", () => {
    expect(procurementDeviation(deal())).toBe(20);
  });

  it("returns null deviation when there is nothing to compare", () => {
    expect(procurementDeviation(deal({ actualProcurementVolume: null }))).toBeNull();
    expect(procurementDeviation(deal({ expectedProcurementVolume: 0 }))).toBeNull();
  });

  it("flags a shortfall only when deviation exceeds the threshold", () => {
    expect(procurementShortfall(deal())).toBe(true); // 20% > 10%
    expect(procurementShortfall(deal({ actualProcurementVolume: 95 }))).toBe(false); // 5% < 10%
  });

  it("does not flag a shortfall at exactly the threshold", () => {
    expect(procurementShortfall(deal({ actualProcurementVolume: 90 }))).toBe(false); // 10% == 10%
  });
});
