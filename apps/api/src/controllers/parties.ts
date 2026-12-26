import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { recordAudit } from "../lib/audit.js";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  contactEmail: z.string().email("Enter a valid email").optional().nullable().or(z.literal("")),
});

function clean(email: string | null | undefined): string | null {
  return email && email.trim() !== "" ? email.trim() : null;
}

// POST /prudent/parties/investors - Prudent onboards a new investor profile.
export async function createInvestor(req: Request, res: Response): Promise<void> {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const investor = await prisma.investor.create({
    data: { name: parsed.data.name, contactEmail: clean(parsed.data.contactEmail) },
  });
  await recordAudit({
    itemType: "Investor",
    itemId: investor.id,
    event: "investor.created",
    whodunnit: req.user!.email,
    data: { name: investor.name },
  });
  res.status(201).json({ investor: { id: investor.id, name: investor.name } });
}

// POST /prudent/parties/investees - Prudent onboards a new investee profile.
export async function createInvestee(req: Request, res: Response): Promise<void> {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const investee = await prisma.investee.create({
    data: { name: parsed.data.name, contactEmail: clean(parsed.data.contactEmail) },
  });
  await recordAudit({
    itemType: "Investee",
    itemId: investee.id,
    event: "investee.created",
    whodunnit: req.user!.email,
    data: { name: investee.name },
  });
  res.status(201).json({ investee: { id: investee.id, name: investee.name } });
}
