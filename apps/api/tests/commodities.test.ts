import { describe, expect, it } from "vitest";
import {
  COMMODITY_CATALOG,
  commoditySlug,
  findCommodity,
  isStale,
  simulatedPrice,
} from "../src/lib/commodities.js";

describe("commoditySlug", () => {
  it("normalises deal commodity names to catalogue slugs", () => {
    expect(commoditySlug("Sesame")).toBe("sesame");
    expect(commoditySlug("Crude Oil (WTI)")).toBe("crude_oil_wti");
    expect(commoditySlug("Brent Crude Oil")).toBe("brent_crude_oil");
  });
});

describe("simulatedPrice", () => {
  const sesame = findCommodity("sesame")!;
  const date = new Date("2026-01-15T00:00:00Z");

  it("is deterministic for a given commodity and day", () => {
    expect(simulatedPrice(sesame, date)).toBe(simulatedPrice(sesame, date));
  });

  it("stays within the ±5% band of the base price", () => {
    for (const spec of COMMODITY_CATALOG) {
      const p = simulatedPrice(spec, date);
      expect(p).toBeGreaterThanOrEqual(spec.base * 0.95);
      expect(p).toBeLessThanOrEqual(spec.base * 1.05);
    }
  });
});

describe("isStale", () => {
  const now = new Date("2026-01-15T12:00:00Z");

  it("flags prices older than 24h", () => {
    expect(isStale(new Date("2026-01-14T11:00:00Z"), now)).toBe(true);
  });

  it("accepts recent prices", () => {
    expect(isStale(new Date("2026-01-15T06:00:00Z"), now)).toBe(false);
  });
});
