import type { Prisma } from "@prisma/client";
import type { AuthUser } from "../types.js";

// Single access-control layer, ported from Rails' DealPolicy::Scope + TransactionsFor.
// Prudent sees every deal; an investor sees only deals for their investor; an
// investee only deals for their business. Investors never see each other's data.

export function dealsVisibleTo(user: AuthUser): Prisma.DealWhereInput {
  switch (user.role) {
    case "PRUDENT":
      return {};
    case "INVESTOR":
      return { investorId: user.investorId ?? -1 };
    case "INVESTEE":
      return { investeeId: user.investeeId ?? -1 };
    default:
      return { id: -1 };
  }
}

// Per-record re-check used by every `show` action.
export function canViewDeal(
  user: AuthUser,
  deal: { investorId: number; investeeId: number },
): boolean {
  if (user.role === "PRUDENT") return true;
  if (user.role === "INVESTOR") return deal.investorId === user.investorId;
  if (user.role === "INVESTEE") return deal.investeeId === user.investeeId;
  return false;
}

// Drafts are internal to Prudent; investor/investee portals only ever see
// published reports (ported from Rails' PublishedReports finder).
export function canSeeDrafts(user: AuthUser): boolean {
  return user.role === "PRUDENT";
}
