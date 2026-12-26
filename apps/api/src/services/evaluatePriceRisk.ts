import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { recordAudit } from "../lib/audit.js";
import { commoditySlug } from "../lib/commodities.js";

export const ADVERSE_PRICE_MOVEMENT = "price_movement";

// A 24h drop beyond this percentage is treated as an adverse movement; twice it
// escalates the alert to HIGH. Kept small so the engine stays testable.
export const PRICE_DROP_THRESHOLD = 5;

export interface PriceMovementRisk {
  shouldAlert: boolean;
  drop: number;
  severity: "MEDIUM" | "HIGH";
}

// Pure decision: given a 24h percentage change (negative = a fall), decide
// whether the movement is adverse enough to raise an alert, and how severe.
export function priceMovementRisk(
  change24hPercent: number | null,
  threshold = PRICE_DROP_THRESHOLD,
): PriceMovementRisk {
  if (change24hPercent === null) return { shouldAlert: false, drop: 0, severity: "MEDIUM" };
  const drop = -change24hPercent; // positive when the price fell
  const severity = drop >= threshold * 2 ? "HIGH" : "MEDIUM";
  return { shouldAlert: drop > threshold, drop, severity };
}

// Automated commodity-price-exposure engine. Idempotent: keeps exactly one open
// price-movement alert per deal while the commodity is falling adversely, and
// auto-resolves it when the price recovers. Mirrors evaluateRisk's lifecycle.
export async function evaluatePriceRisk(
  dealId: number,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;

  const deal = await client.deal.findUnique({ where: { id: dealId } });
  if (!deal) return;

  const latest = await client.commodityPrice.findFirst({
    where: { commodity: commoditySlug(deal.commodity) },
    orderBy: { fetchedAt: "desc" },
  });

  const change = latest?.change24hPercent == null ? null : Number(latest.change24hPercent);
  const decision = priceMovementRisk(change);

  const existing = await client.riskAlert.findFirst({
    where: { dealId, category: ADVERSE_PRICE_MOVEMENT, status: "OPEN" },
  });

  if (decision.shouldAlert && latest) {
    const price = `${latest.currency} ${Number(latest.price).toLocaleString()}`;
    const title = `Adverse ${deal.commodity} price movement (${decision.drop}%)`;
    const description =
      `The market price of ${deal.commodity} fell ${decision.drop}% in 24h to ${price} ${latest.unit}, ` +
      `putting the transaction's projected margin at risk.`;

    if (existing) {
      await client.riskAlert.update({
        where: { id: existing.id },
        data: { title, description, severity: decision.severity },
      });
      return;
    }

    const created = await client.riskAlert.create({
      data: {
        dealId,
        category: ADVERSE_PRICE_MOVEMENT,
        title,
        description,
        severity: decision.severity,
        source: "AUTOMATED",
        status: "OPEN",
      },
    });
    await recordAudit({
      itemType: "RiskAlert",
      itemId: created.id,
      event: "alert.opened",
      whodunnit: "system",
      data: { drop: decision.drop, threshold: PRICE_DROP_THRESHOLD },
      tx: client,
    });
    return;
  }

  // Price has recovered within tolerance: resolve any open price-movement alert.
  if (existing) {
    await client.riskAlert.update({
      where: { id: existing.id },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });
    await recordAudit({
      itemType: "RiskAlert",
      itemId: existing.id,
      event: "alert.resolved",
      whodunnit: "system",
      tx: client,
    });
  }
}

// Re-evaluate price risk for every deal (called after a fresh price fetch).
export async function evaluatePriceRiskForAllDeals(): Promise<void> {
  const deals = await prisma.deal.findMany({ select: { id: true } });
  for (const d of deals) {
    await evaluatePriceRisk(d.id);
  }
}
