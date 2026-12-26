import { describe, expect, it } from "vitest";
import {
  outstandingExposure,
  procurementDeviation,
  procurementRisk,
  projectedGrossProfit,
  projectedMarginPercent,
  projectedUnitMargin,
  type DealLike,
} from "../src/lib/dealMetrics.js";
import { priceMovementRisk } from "../src/services/evaluatePriceRisk.js";

function deal(overrides: Partial<DealLike> = {}): DealLike {
  return {
    capitalDeployed: 100_000_000,
    expectedProcurementVolume: 100,
    actualProcurementVolume: 80,
    deviationThreshold: 10,
    procurementPrice: 1_800,
    projectedSellingPrice: 2_200,
    repayments: [{ amount: 20_000_000 }],
    ...overrides,
  };
}

describe("procurement risk decision", () => {
  it("raises a HIGH alert when the shortfall is at least twice the threshold", () => {
    const r = procurementRisk(deal({ actualProcurementVolume: 80 })); // 20% vs 10%
    expect(r.shouldAlert).toBe(true);
    expect(r.deviation).toBe(20);
    expect(r.severity).toBe("HIGH");
  });

  it("raises a MEDIUM alert for a shortfall above but under twice the threshold", () => {
    const r = procurementRisk(deal({ actualProcurementVolume: 85 })); // 15% vs 10%
    expect(r.shouldAlert).toBe(true);
    expect(r.severity).toBe("MEDIUM");
  });

  it("does not alert when the deviation is exactly at the threshold", () => {
    const r = procurementRisk(deal({ actualProcurementVolume: 90 })); // 10% vs 10%
    expect(r.shouldAlert).toBe(false);
  });

  it("clears once a published recovery brings volume back within tolerance", () => {
    // Publishing a report promotes verified volume onto the deal; 95/100 = 5%.
    const recovered = deal({ actualProcurementVolume: 95 });
    expect(procurementDeviation(recovered)).toBe(5);
    expect(procurementRisk(recovered).shouldAlert).toBe(false);
  });
});

describe("adverse price-movement decision", () => {
  it("ignores a missing or positive 24h change", () => {
    expect(priceMovementRisk(null).shouldAlert).toBe(false);
    expect(priceMovementRisk(3.2).shouldAlert).toBe(false);
  });

  it("raises a MEDIUM alert for a moderate fall beyond the threshold", () => {
    const r = priceMovementRisk(-7); // 7% drop vs 5% threshold
    expect(r.shouldAlert).toBe(true);
    expect(r.drop).toBe(7);
    expect(r.severity).toBe("MEDIUM");
  });

  it("escalates to HIGH when the fall is at least twice the threshold", () => {
    const r = priceMovementRisk(-12); // 12% drop
    expect(r.shouldAlert).toBe(true);
    expect(r.severity).toBe("HIGH");
  });

  it("does not alert on a fall exactly at the threshold", () => {
    expect(priceMovementRisk(-5).shouldAlert).toBe(false);
  });
});

describe("transaction economics", () => {
  it("computes unit margin, gross profit and margin percent from deal prices", () => {
    const d = deal();
    expect(projectedUnitMargin(d)).toBe(400); // 2200 - 1800
    expect(projectedGrossProfit(d)).toBe(40_000); // 400 * 100
    expect(projectedMarginPercent(d)).toBeCloseTo(22.22, 1); // 400 / 1800
  });

  it("returns null when either price is missing", () => {
    const d = deal({ projectedSellingPrice: null });
    expect(projectedUnitMargin(d)).toBeNull();
    expect(projectedGrossProfit(d)).toBeNull();
    expect(projectedMarginPercent(d)).toBeNull();
  });
});

describe("repayment reduces outstanding exposure", () => {
  it("recomputes exposure from capital minus repayments", () => {
    expect(outstandingExposure(deal())).toBe(80_000_000); // 100m - 20m
    const afterSecond = deal({ repayments: [{ amount: 20_000_000 }, { amount: 30_000_000 }] });
    expect(outstandingExposure(afterSecond)).toBe(50_000_000);
  });
});
