import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { canSeeDrafts, canViewDeal } from "../lib/access.js";
import { recordAudit, auditTrailFor } from "../lib/audit.js";
import { evidenceUrl } from "../lib/uploads.js";
import { serializeReport } from "../serializers/report.js";
import { PublishError, publishReport } from "../services/publishReport.js";

// Loads a deal the current user may view, or sends 404.
async function loadVisibleDeal(req: Request, res: Response) {
  const dealId = Number(req.params.id);
  const deal = await prisma.deal.findUnique({ where: { id: dealId } });
  if (!deal || !canViewDeal(req.user!, deal)) {
    res.status(404).json({ error: "Transaction not found" });
    return null;
  }
  return deal;
}

// GET /{portal}/transactions/:id/reports
export async function listReports(req: Request, res: Response): Promise<void> {
  const deal = await loadVisibleDeal(req, res);
  if (!deal) return;

  const reports = await prisma.monitoringReport.findMany({
    where: {
      dealId: deal.id,
      ...(canSeeDrafts(req.user!) ? {} : { status: "PUBLISHED" }),
    },
    include: { evidence: true },
    orderBy: { createdAt: "desc" },
  });

  const audit = await auditTrailFor(
    "MonitoringReport",
    reports.map((r) => r.id),
  );
  const auditByReport = new Map<number, typeof audit>();
  for (const a of audit) {
    const list = auditByReport.get(a.itemId) ?? [];
    list.push(a);
    auditByReport.set(a.itemId, list);
  }

  res.json({
    reports: reports.map((r) => serializeReport(r, auditByReport.get(r.id) ?? [])),
  });
}

const createSchema = z.object({
  title: z.string().min(1, "Title is required"),
  observations: z.string().optional().nullable(),
  findings: z.string().optional().nullable(),
  reportedActualVolume: z.coerce.number().optional().nullable(),
});

// POST /prudent/transactions/:id/reports — create a draft report with evidence.
export async function createReport(req: Request, res: Response): Promise<void> {
  const deal = await loadVisibleDeal(req, res);
  if (!deal) return;

  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];

  const report = await prisma.monitoringReport.create({
    data: {
      dealId: deal.id,
      title: data.title,
      observations: data.observations ?? null,
      findings: data.findings ?? null,
      reportedActualVolume: data.reportedActualVolume ?? null,
      status: "DRAFT",
      evidence: {
        create: files.map((f) => ({
          filename: f.originalname,
          url: evidenceUrl(f.filename),
          contentType: f.mimetype,
          byteSize: f.size,
        })),
      },
    },
    include: { evidence: true },
  });

  await recordAudit({
    itemType: "MonitoringReport",
    itemId: report.id,
    event: "report.created",
    whodunnit: req.user!.email,
    data: { title: report.title, evidenceCount: files.length },
  });

  const audit = await auditTrailFor("MonitoringReport", [report.id]);
  res.status(201).json({ report: serializeReport(report, audit) });
}

// POST /prudent/transactions/:id/reports/:reportId/publish
export async function publishReportAction(req: Request, res: Response): Promise<void> {
  const deal = await loadVisibleDeal(req, res);
  if (!deal) return;

  const report = await prisma.monitoringReport.findFirst({
    where: { id: Number(req.params.reportId), dealId: deal.id },
  });
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }

  try {
    await publishReport({ reportId: report.id, verifiedBy: req.user!.email });
  } catch (err) {
    if (err instanceof PublishError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }

  const updated = await prisma.monitoringReport.findUnique({
    where: { id: report.id },
    include: { evidence: true },
  });
  const audit = await auditTrailFor("MonitoringReport", [report.id]);
  res.json({ report: serializeReport(updated!, audit) });
}

// GET /{portal}/transactions/:id/reports/:reportId
export async function showReport(req: Request, res: Response): Promise<void> {
  const deal = await loadVisibleDeal(req, res);
  if (!deal) return;

  const report = await prisma.monitoringReport.findFirst({
    where: {
      id: Number(req.params.reportId),
      dealId: deal.id,
      ...(canSeeDrafts(req.user!) ? {} : { status: "PUBLISHED" }),
    },
    include: { evidence: true },
  });
  if (!report) {
    res.status(404).json({ error: "Report not found" });
    return;
  }

  const audit = await auditTrailFor("MonitoringReport", [report.id]);
  res.json({ report: serializeReport(report, audit) });
}
