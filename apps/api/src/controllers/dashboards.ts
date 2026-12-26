import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { dealsVisibleTo } from "../lib/access.js";
import type { AuthUser } from "../types.js";
import { outstandingExposure, principalRepaid, procurementShortfall } from "../lib/dealMetrics.js";

// Portfolio roll-up for a set of deals the user can see. Shared by the investor
// (and, in later slices, investee and Prudent) dashboards.
export async function portfolioSummary(user: AuthUser) {
  const deals = await prisma.deal.findMany({
    where: dealsVisibleTo(user),
    include: { investor: true, investee: true, repayments: true, riskAlerts: true },
    orderBy: { createdAt: "desc" },
  });

  const dealIds = deals.map((d) => d.id);
  const openAlerts = deals.flatMap((d) =>
    d.riskAlerts
      .filter((a) => a.status === "OPEN")
      .map((a) => ({
        dealId: d.id,
        dealReference: d.reference,
        title: a.title,
        severity: a.severity,
        createdAt: a.createdAt,
      })),
  );

  const recentReports = await prisma.monitoringReport.findMany({
    where: { dealId: { in: dealIds }, status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 5,
    include: { deal: true },
  });

  const totals = {
    dealCount: deals.length,
    activeCount: deals.filter((d) => d.status === "ACTIVE").length,
    completedCount: deals.filter((d) => d.status === "COMPLETED").length,
    capitalDeployed: deals.reduce((s, d) => s + Number(d.capitalDeployed), 0),
    principalRepaid: deals.reduce((s, d) => s + principalRepaid(d), 0),
    outstandingExposure: deals.reduce((s, d) => s + outstandingExposure(d), 0),
    openAlerts: openAlerts.length,
  };

  return {
    totals,
    deals: deals.map((d) => ({
      id: d.id,
      reference: d.reference,
      investor: d.investor.name,
      investee: d.investee.name,
      commodity: d.commodity,
      status: d.status,
      outstandingExposure: outstandingExposure(d),
      procurementShortfall: procurementShortfall(d),
    })),
    openAlerts: openAlerts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    recentReports: recentReports.map((r) => ({
      dealId: r.dealId,
      dealReference: r.deal.reference,
      title: r.title,
      publishedAt: r.publishedAt,
    })),
  };
}

// GET /investor - portfolio dashboard for the signed-in investor.
export async function investorDashboard(req: Request, res: Response): Promise<void> {
  const summary = await portfolioSummary(req.user!);
  res.json(summary);
}

// GET /investee - dashboard for the signed-in investee, plus the list of which
// investors have financing access to each of their transactions.
export async function investeeDashboard(req: Request, res: Response): Promise<void> {
  const summary = await portfolioSummary(req.user!);

  const deals = await prisma.deal.findMany({
    where: dealsVisibleTo(req.user!),
    include: { investor: true },
    orderBy: { createdAt: "desc" },
  });

  const byInvestor = new Map<number, { investor: string; transactions: string[] }>();
  for (const d of deals) {
    const entry = byInvestor.get(d.investorId) ?? { investor: d.investor.name, transactions: [] };
    entry.transactions.push(d.reference);
    byInvestor.set(d.investorId, entry);
  }

  res.json({ ...summary, investorAccess: [...byInvestor.values()] });
}

interface PartyRollup {
  name: string;
  dealCount: number;
  outstandingExposure: number;
  openAlerts: number;
}

// GET /prudent - monitoring dashboard across all transactions, with exposure
// broken down by investor and by investee.
export async function prudentDashboard(req: Request, res: Response): Promise<void> {
  const summary = await portfolioSummary(req.user!);

  const deals = await prisma.deal.findMany({
    include: { investor: true, investee: true, repayments: true, riskAlerts: true },
  });

  const roll = (keyName: (d: (typeof deals)[number]) => string) => {
    const map = new Map<string, PartyRollup>();
    for (const d of deals) {
      const name = keyName(d);
      const entry = map.get(name) ?? { name, dealCount: 0, outstandingExposure: 0, openAlerts: 0 };
      entry.dealCount += 1;
      entry.outstandingExposure += outstandingExposure(d);
      entry.openAlerts += d.riskAlerts.filter((a) => a.status === "OPEN").length;
      map.set(name, entry);
    }
    return [...map.values()].sort((a, b) => b.outstandingExposure - a.outstandingExposure);
  };

  res.json({
    ...summary,
    byInvestor: roll((d) => d.investor.name),
    byInvestee: roll((d) => d.investee.name),
  });
}
