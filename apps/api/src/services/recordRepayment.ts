import { prisma } from "../db.js";
import { recordAudit } from "../lib/audit.js";
import { outstandingExposure } from "../lib/dealMetrics.js";

export class RepaymentError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Ported from Rails' RecordRepayment service. A repayment can never exceed the
// deal's outstanding exposure; once exposure reaches zero the deal is marked
// completed. Runs in a transaction so the exposure check and the write are atomic.
export async function recordRepayment(params: {
  dealId: number;
  amount: number;
  recordedOn: Date;
  note?: string | null;
  recordedBy: string;
}) {
  return prisma.$transaction(async (tx) => {
    const deal = await tx.deal.findUnique({
      where: { id: params.dealId },
      include: { repayments: true },
    });
    if (!deal) throw new RepaymentError("Transaction not found", 404);

    if (params.amount <= 0) {
      throw new RepaymentError("Repayment amount must be greater than zero", 422);
    }

    const outstanding = outstandingExposure(deal);
    if (params.amount > outstanding) {
      throw new RepaymentError(
        `Repayment of ${params.amount} exceeds outstanding exposure of ${outstanding}`,
        422,
      );
    }

    const repayment = await tx.repayment.create({
      data: {
        dealId: params.dealId,
        amount: params.amount,
        recordedOn: params.recordedOn,
        note: params.note ?? null,
      },
    });

    const remaining = outstanding - params.amount;
    if (remaining <= 0 && deal.status === "ACTIVE") {
      await tx.deal.update({ where: { id: params.dealId }, data: { status: "COMPLETED" } });
    }

    await recordAudit({
      itemType: "Deal",
      itemId: params.dealId,
      event: "repayment.recorded",
      whodunnit: params.recordedBy,
      data: { amount: params.amount, remainingExposure: remaining },
      tx,
    });

    return repayment;
  });
}
