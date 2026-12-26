import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { canViewDeal } from "../lib/access.js";
import { recordAudit } from "../lib/audit.js";

const createSchema = z.object({
  body: z.string().min(1, "Recommendation is required"),
  riskAlertId: z.coerce.number().int().positive().optional().nullable(),
});

// POST /prudent/transactions/:id/recommendations - Prudent attaches a mitigation
// recommendation to a deal, optionally against a specific risk alert. Investors
// and investees read them through the deal payload.
export async function createRecommendation(req: Request, res: Response): Promise<void> {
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
  const { body, riskAlertId } = parsed.data;

  // A linked alert must belong to this deal.
  if (riskAlertId) {
    const alert = await prisma.riskAlert.findFirst({ where: { id: riskAlertId, dealId } });
    if (!alert) {
      res.status(422).json({ error: "Risk alert does not belong to this transaction" });
      return;
    }
  }

  const recommendation = await prisma.recommendation.create({
    data: {
      dealId,
      riskAlertId: riskAlertId ?? null,
      body,
      createdBy: req.user!.email,
    },
  });

  await recordAudit({
    itemType: "Recommendation",
    itemId: recommendation.id,
    event: "recommendation.created",
    whodunnit: req.user!.email,
    data: { dealId, riskAlertId: riskAlertId ?? null },
  });

  res.status(201).json({
    recommendation: {
      id: recommendation.id,
      body: recommendation.body,
      createdBy: recommendation.createdBy,
      riskAlertId: recommendation.riskAlertId,
      createdAt: recommendation.createdAt,
    },
  });
}
