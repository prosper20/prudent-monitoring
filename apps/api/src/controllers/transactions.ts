import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db.js";
import { canViewDeal, dealsVisibleTo } from "../lib/access.js";
import { commoditySlug } from "../lib/commodities.js";
import { latestPriceFor, latestPrices, priceHistoryFor } from "../services/fetchCommodityPrices.js";
import { serializeDeal } from "../serializers/deal.js";

const dealInclude = {
  investor: true,
  investee: true,
  repayments: true,
  milestones: true,
  riskAlerts: true,
  recommendations: true,
} satisfies Prisma.DealInclude;

// GET /{portal}/transactions - scoped list for the current user.
export async function listTransactions(req: Request, res: Response): Promise<void> {
  const deals = await prisma.deal.findMany({
    where: dealsVisibleTo(req.user!),
    include: dealInclude,
    orderBy: { createdAt: "desc" },
  });
  const prices = await latestPrices();
  res.json({
    transactions: deals.map((d) => serializeDeal(d, prices.get(commoditySlug(d.commodity)) ?? null)),
  });
}

// GET /{portal}/transactions/:id - single deal, re-authorised per record.
export async function showTransaction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const deal = await prisma.deal.findUnique({ where: { id }, include: dealInclude });
  if (!deal || !canViewDeal(req.user!, deal)) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }
  const price = await latestPriceFor(commoditySlug(deal.commodity));
  res.json({ transaction: serializeDeal(deal, price) });
}

// GET /prudent/parties - investor/investee options for the new-transaction form.
export async function listParties(_req: Request, res: Response): Promise<void> {
  const [investors, investees] = await Promise.all([
    prisma.investor.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.investee.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  res.json({ investors, investees });
}

// GET /{portal}/transactions/:id/price-history - history for the deal's commodity.
export async function priceHistory(req: Request, res: Response): Promise<void> {
  const deal = await prisma.deal.findUnique({ where: { id: Number(req.params.id) } });
  if (!deal || !canViewDeal(req.user!, deal)) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }
  const slug = commoditySlug(deal.commodity);
  const rows = await priceHistoryFor(slug);
  res.json({
    commodity: deal.commodity,
    commoditySlug: slug,
    unit: rows[0]?.unit ?? null,
    currency: rows[0]?.currency ?? null,
    history: rows.map((r) => ({
      date: r.fetchedAt,
      price: Number(r.price),
      simulated: r.simulated,
    })),
  });
}

const milestoneSchema = z.object({
  name: z.string().min(1),
  targetDate: z.string().optional().nullable(),
});

const createSchema = z.object({
  investorId: z.coerce.number().int().positive(),
  investeeId: z.coerce.number().int().positive(),
  reference: z.string().min(1),
  commodity: z.string().min(1),
  commercialActivity: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  capitalDeployed: z.coerce.number().min(0).optional(),
  expectedProcurementVolume: z.coerce.number().optional().nullable(),
  actualProcurementVolume: z.coerce.number().optional().nullable(),
  deviationThreshold: z.coerce.number().min(0).optional(),
  procurementPrice: z.coerce.number().optional().nullable(),
  projectedSellingPrice: z.coerce.number().optional().nullable(),
  startedOn: z.string().optional().nullable(),
  expectedCompletionOn: z.string().optional().nullable(),
  milestones: z.array(milestoneSchema).optional(),
});

function toDate(value?: string | null): Date | null {
  return value ? new Date(value) : null;
}

// POST /prudent/transactions - Prudent-only create (deal + milestones).
export async function createTransaction(req: Request, res: Response): Promise<void> {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;

  try {
    const deal = await prisma.deal.create({
      data: {
        investorId: data.investorId,
        investeeId: data.investeeId,
        reference: data.reference,
        commodity: data.commodity,
        commercialActivity: data.commercialActivity ?? null,
        unit: data.unit || "metric tonnes",
        capitalDeployed: data.capitalDeployed ?? 0,
        expectedProcurementVolume: data.expectedProcurementVolume ?? null,
        actualProcurementVolume: data.actualProcurementVolume ?? null,
        deviationThreshold: data.deviationThreshold ?? 10,
        procurementPrice: data.procurementPrice ?? null,
        projectedSellingPrice: data.projectedSellingPrice ?? null,
        startedOn: toDate(data.startedOn),
        expectedCompletionOn: toDate(data.expectedCompletionOn),
        milestones: {
          create: (data.milestones ?? [])
            .filter((m) => m.name.trim().length > 0)
            .map((m) => ({ name: m.name, targetDate: toDate(m.targetDate) })),
        },
      },
      include: dealInclude,
    });
    res.status(201).json({ transaction: serializeDeal(deal) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      res.status(422).json({
        error: "Reference has already been taken",
        details: { fieldErrors: { reference: ["Reference has already been taken"] } },
      });
      return;
    }
    throw err;
  }
}
