import { prisma } from "../db.js";
import { recordAudit } from "../lib/audit.js";
import { evaluateRisk } from "./evaluateRisk.js";

export class PublishError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Ported from Rails' PublishReport service. Moves a draft to published in one
// atomic transaction: stamps who verified it and when, and promotes the
// report's verified volume onto the deal so downstream metrics reflect reality.
// (Automated risk re-evaluation is wired in a later slice.)
export async function publishReport(params: { reportId: number; verifiedBy: string }) {
  return prisma.$transaction(async (tx) => {
    const report = await tx.monitoringReport.findUnique({ where: { id: params.reportId } });
    if (!report) throw new PublishError("Report not found", 404);
    if (report.status === "PUBLISHED") {
      throw new PublishError("Report is already published", 409);
    }

    const updated = await tx.monitoringReport.update({
      where: { id: report.id },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
        verifiedBy: params.verifiedBy,
      },
      include: { evidence: true },
    });

    if (report.reportedActualVolume !== null) {
      await tx.deal.update({
        where: { id: report.dealId },
        data: { actualProcurementVolume: report.reportedActualVolume },
      });
      // Re-run automated risk detection against the freshly verified volume.
      await evaluateRisk(report.dealId, tx);
    }

    await recordAudit({
      itemType: "MonitoringReport",
      itemId: report.id,
      event: "report.published",
      whodunnit: params.verifiedBy,
      data: { reportedActualVolume: report.reportedActualVolume?.toString() ?? null },
      tx,
    });

    return updated;
  });
}
