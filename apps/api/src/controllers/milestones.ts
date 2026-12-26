import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { canViewDeal } from "../lib/access.js";
import { recordAudit } from "../lib/audit.js";

const STATUSES = ["PENDING", "IN_PROGRESS", "ACHIEVED", "MISSED"] as const;

async function loadDeal(req: Request, res: Response) {
  const deal = await prisma.deal.findUnique({ where: { id: Number(req.params.id) } });
  if (!deal || !canViewDeal(req.user!, deal)) {
    res.status(404).json({ error: "Transaction not found" });
    return null;
  }
  return deal;
}

function serialize(m: { id: number; name: string; targetDate: Date | null; status: string }) {
  return { id: m.id, name: m.name, targetDate: m.targetDate, status: m.status };
}

const createSchema = z.object({
  name: z.string().min(1, "Name is required"),
  targetDate: z.string().optional().nullable(),
  status: z.enum(STATUSES).optional(),
});

// POST /prudent/transactions/:id/milestones - add a milestone to a deal.
export async function createMilestone(req: Request, res: Response): Promise<void> {
  const deal = await loadDeal(req, res);
  if (!deal) return;

  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const milestone = await prisma.milestone.create({
    data: {
      dealId: deal.id,
      name: parsed.data.name,
      targetDate: parsed.data.targetDate ? new Date(parsed.data.targetDate) : null,
      status: parsed.data.status ?? "PENDING",
    },
  });
  await recordAudit({
    itemType: "Milestone",
    itemId: milestone.id,
    event: "milestone.created",
    whodunnit: req.user!.email,
    data: { dealId: deal.id, name: milestone.name, status: milestone.status },
  });
  res.status(201).json({ milestone: serialize(milestone) });
}

const updateSchema = z.object({
  status: z.enum(STATUSES).optional(),
  name: z.string().min(1).optional(),
  targetDate: z.string().optional().nullable(),
});

// PATCH /prudent/transactions/:id/milestones/:milestoneId - update progress.
export async function updateMilestone(req: Request, res: Response): Promise<void> {
  const deal = await loadDeal(req, res);
  if (!deal) return;

  const milestone = await prisma.milestone.findFirst({
    where: { id: Number(req.params.milestoneId), dealId: deal.id },
  });
  if (!milestone) {
    res.status(404).json({ error: "Milestone not found" });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;

  const updated = await prisma.milestone.update({
    where: { id: milestone.id },
    data: {
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.targetDate !== undefined
        ? { targetDate: data.targetDate ? new Date(data.targetDate) : null }
        : {}),
    },
  });
  await recordAudit({
    itemType: "Milestone",
    itemId: updated.id,
    event: "milestone.updated",
    whodunnit: req.user!.email,
    data: { dealId: deal.id, status: updated.status },
  });
  res.json({ milestone: serialize(updated) });
}
