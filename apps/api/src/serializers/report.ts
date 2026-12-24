import type { Prisma } from "@prisma/client";

export type ReportWithEvidence = Prisma.MonitoringReportGetPayload<{
  include: { evidence: true };
}>;

export interface AuditEntry {
  event: string;
  whodunnit: string | null;
  createdAt: Date;
}

export function serializeReport(report: ReportWithEvidence, audit: AuditEntry[] = []) {
  return {
    id: report.id,
    dealId: report.dealId,
    title: report.title,
    observations: report.observations,
    findings: report.findings,
    status: report.status,
    reportedActualVolume:
      report.reportedActualVolume === null ? null : Number(report.reportedActualVolume),
    publishedAt: report.publishedAt,
    verifiedBy: report.verifiedBy,
    createdAt: report.createdAt,
    evidence: report.evidence.map((e) => ({
      id: e.id,
      filename: e.filename,
      url: e.url,
      contentType: e.contentType,
      byteSize: e.byteSize,
    })),
    audit: audit
      .filter((a) => a.event.startsWith("report."))
      .map((a) => ({ event: a.event, whodunnit: a.whodunnit, createdAt: a.createdAt })),
  };
}
