import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { canViewDeal } from "../lib/access.js";
import { RepaymentError, recordRepayment } from "../services/recordRepayment.js";

const createSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  recordedOn: z.string().optional().nullable(),
  note: z.string().optional().nullable(),
});

// POST /prudent/transactions/:id/repayments — Prudent records a repayment.
export async function createRepayment(req: Request, res: Response): Promise<void> {
  const dealId = Number(req.params.id);
  const deal = await prisma.deal.findUnique({ where: { id: dealId } });
  if (!deal || !canViewDeal(req.user!, deal)) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }

  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  try {
    const repayment = await recordRepayment({
      dealId,
      amount: parsed.data.amount,
      recordedOn: parsed.data.recordedOn ? new Date(parsed.data.recordedOn) : new Date(),
      note: parsed.data.note ?? null,
      recordedBy: req.user!.email,
    });
    res.status(201).json({
      repayment: {
        id: repayment.id,
        amount: Number(repayment.amount),
        recordedOn: repayment.recordedOn,
        note: repayment.note,
      },
    });
  } catch (err) {
    if (err instanceof RepaymentError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
}
