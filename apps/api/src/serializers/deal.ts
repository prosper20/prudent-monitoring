import type { CommodityPrice, Prisma } from "@prisma/client";
import {
  outstandingExposure,
  principalRepaid,
  procurementDeviation,
  procurementShortfall,
  projectedGrossProfit,
  projectedMarginPercent,
  projectedUnitMargin,
} from "../lib/dealMetrics.js";
import { commoditySlug, isStale } from "../lib/commodities.js";

// A deal loaded with the relations the serializer reads.
export type DealForSerialize = Prisma.DealGetPayload<{
  include: {
    investor: true;
    investee: true;
    repayments: true;
    milestones: true;
    riskAlerts: true;
    recommendations: true;
  };
}>;

function n(value: Prisma.Decimal | number | string | null): number | null {
  return value === null ? null : Number(value);
}

export function serializeDeal(deal: DealForSerialize, price?: CommodityPrice | null) {
  return {
    id: deal.id,
    reference: deal.reference,
    commodity: deal.commodity,
    commoditySlug: commoditySlug(deal.commodity),
    marketPrice: price
      ? {
          price: Number(price.price),
          currency: price.currency,
          unit: price.unit,
          source: price.source,
          simulated: price.simulated,
          stale: isStale(price.fetchedAt),
          change24hPercent: price.change24hPercent === null ? null : Number(price.change24hPercent),
          fetchedAt: price.fetchedAt,
        }
      : null,
    commercialActivity: deal.commercialActivity,
    unit: deal.unit,
    status: deal.status,
    capitalDeployed: Number(deal.capitalDeployed),
    principalRepaid: principalRepaid(deal),
    outstandingExposure: outstandingExposure(deal),
    expectedProcurementVolume: n(deal.expectedProcurementVolume),
    actualProcurementVolume: n(deal.actualProcurementVolume),
    deviationThreshold: Number(deal.deviationThreshold),
    procurementDeviation: procurementDeviation(deal),
    procurementShortfall: procurementShortfall(deal),
    procurementPrice: n(deal.procurementPrice),
    projectedSellingPrice: n(deal.projectedSellingPrice),
    economics: {
      procurementPrice: n(deal.procurementPrice),
      projectedSellingPrice: n(deal.projectedSellingPrice),
      unitMargin: projectedUnitMargin(deal),
      grossProfit: projectedGrossProfit(deal),
      marginPercent: projectedMarginPercent(deal),
    },
    startedOn: deal.startedOn,
    expectedCompletionOn: deal.expectedCompletionOn,
    investor: { id: deal.investor.id, name: deal.investor.name },
    investee: { id: deal.investee.id, name: deal.investee.name },
    milestones: deal.milestones.map((m) => ({
      id: m.id,
      name: m.name,
      targetDate: m.targetDate,
      status: m.status,
    })),
    riskAlerts: deal.riskAlerts
      .slice()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((a) => ({
        id: a.id,
        category: a.category,
        title: a.title,
        description: a.description,
        severity: a.severity,
        source: a.source,
        status: a.status,
        resolvedAt: a.resolvedAt,
        createdAt: a.createdAt,
      })),
    recommendations: deal.recommendations
      .slice()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((r) => ({
        id: r.id,
        body: r.body,
        createdBy: r.createdBy,
        riskAlertId: r.riskAlertId,
        createdAt: r.createdAt,
      })),
    repayments: deal.repayments
      .slice()
      .sort((a, b) => b.recordedOn.getTime() - a.recordedOn.getTime())
      .map((r) => ({
        id: r.id,
        amount: Number(r.amount),
        recordedOn: r.recordedOn,
        note: r.note,
      })),
  };
}
