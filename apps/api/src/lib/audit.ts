import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";

// Lightweight change trail (replaces Rails' PaperTrail). Every meaningful
// mutation to a monitored record writes one row.
export async function recordAudit(params: {
  itemType: string;
  itemId: number;
  event: string;
  whodunnit?: string | null;
  data?: Prisma.InputJsonValue;
  // Optional transaction client so the audit row commits with its change.
  tx?: Prisma.TransactionClient;
}): Promise<void> {
  const client = params.tx ?? prisma;
  await client.auditLog.create({
    data: {
      itemType: params.itemType,
      itemId: params.itemId,
      event: params.event,
      whodunnit: params.whodunnit ?? null,
      data: params.data,
    },
  });
}

export async function auditTrailFor(itemType: string, itemIds: number[]) {
  if (itemIds.length === 0) return [];
  return prisma.auditLog.findMany({
    where: { itemType, itemId: { in: itemIds } },
    orderBy: { createdAt: "asc" },
  });
}
