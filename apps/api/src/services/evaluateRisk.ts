import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { recordAudit } from "../lib/audit.js";
import { procurementDeviation, procurementShortfall } from "../lib/dealMetrics.js";

export const PROCUREMENT_DEVIATION = "procurement_deviation";

// Automated procurement-deviation risk engine. Idempotent: raises exactly one open
// procurement-deviation alert while the shortfall persists, keeps it current,
// and auto-resolves it once the deviation returns within the threshold.
export async function evaluateRisk(
  dealId: number,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;

  const deal = await client.deal.findUnique({ where: { id: dealId } });
  if (!deal) return;

  const existing = await client.riskAlert.findFirst({
    where: { dealId, category: PROCUREMENT_DEVIATION, status: "OPEN" },
  });

  if (procurementShortfall(deal)) {
    const deviation = procurementDeviation(deal) ?? 0;
    const threshold = Number(deal.deviationThreshold);
    const severity = deviation >= threshold * 2 ? "HIGH" : "MEDIUM";
    const title = `Procurement shortfall of ${deviation}%`;
    const description =
      `Verified procurement volume is ${deviation}% below plan, ` +
      `exceeding the ${threshold}% deviation threshold.`;

    if (existing) {
      // Keep the live alert current without creating duplicates.
      await client.riskAlert.update({
        where: { id: existing.id },
        data: { title, description, severity },
      });
      return;
    }

    const created = await client.riskAlert.create({
      data: {
        dealId,
        category: PROCUREMENT_DEVIATION,
        title,
        description,
        severity,
        source: "AUTOMATED",
        status: "OPEN",
      },
    });
    await recordAudit({
      itemType: "RiskAlert",
      itemId: created.id,
      event: "alert.opened",
      whodunnit: "system",
      data: { deviation, threshold },
      tx: client,
    });
    return;
  }

  // No shortfall: resolve any open alert.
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
