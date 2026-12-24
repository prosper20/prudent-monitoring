import { describe, expect, it } from "vitest";
import { canSeeDrafts, canViewDeal, dealsVisibleTo } from "../src/lib/access.js";
import type { AuthUser } from "../src/types.js";

// Mirrors the Rails DealPolicy::Scope + TransactionsFor tests: strict separation
// between investors, and read-only portals never seeing each other's data.
const prudent: AuthUser = { id: 1, name: "P", email: "p@x", role: "PRUDENT", investorId: null, investeeId: null };
const investorA: AuthUser = { id: 2, name: "A", email: "a@x", role: "INVESTOR", investorId: 10, investeeId: null };
const investeeAlpha: AuthUser = { id: 3, name: "Al", email: "al@x", role: "INVESTEE", investorId: null, investeeId: 20 };

describe("dealsVisibleTo", () => {
  it("gives Prudent an unscoped filter (all deals)", () => {
    expect(dealsVisibleTo(prudent)).toEqual({});
  });

  it("scopes an investor to their own investorId", () => {
    expect(dealsVisibleTo(investorA)).toEqual({ investorId: 10 });
  });

  it("scopes an investee to their own investeeId", () => {
    expect(dealsVisibleTo(investeeAlpha)).toEqual({ investeeId: 20 });
  });
});

describe("canViewDeal", () => {
  const dealForA = { investorId: 10, investeeId: 20 };
  const dealForB = { investorId: 11, investeeId: 21 };

  it("lets Prudent view any deal", () => {
    expect(canViewDeal(prudent, dealForB)).toBe(true);
  });

  it("lets an investor view only their own deal", () => {
    expect(canViewDeal(investorA, dealForA)).toBe(true);
    expect(canViewDeal(investorA, dealForB)).toBe(false);
  });

  it("lets an investee view only their own deal", () => {
    expect(canViewDeal(investeeAlpha, dealForA)).toBe(true);
    expect(canViewDeal(investeeAlpha, dealForB)).toBe(false);
  });
});

describe("canSeeDrafts", () => {
  it("is true only for Prudent", () => {
    expect(canSeeDrafts(prudent)).toBe(true);
    expect(canSeeDrafts(investorA)).toBe(false);
    expect(canSeeDrafts(investeeAlpha)).toBe(false);
  });
});
