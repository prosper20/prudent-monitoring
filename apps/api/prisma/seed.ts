// Idempotent seed. Mirrors the sample transactions from the brief and creates
// one login per role (plus a second investor to demonstrate data separation).
// Run with: npm run seed  (from apps/api)

import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth.js";
import { outstandingExposure } from "../src/lib/dealMetrics.js";
import { evaluateRisk } from "../src/services/evaluateRisk.js";
import { backfillCommodityPrices, fetchCommodityPrices } from "../src/services/fetchCommodityPrices.js";

const prisma = new PrismaClient();
const PASSWORD = "password";

async function main() {
  console.log("Clearing existing data...");
  // Truncate with RESTART IDENTITY so IDs are deterministic across reseeds.
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "Recommendation","RiskAlert","Evidence","MonitoringReport","Repayment","Milestone","Deal","User","Investor","Investee","CommodityPrice","AuditLog" RESTART IDENTITY CASCADE;`,
  );

  // --- Investors & Investees ---
  const investorA = await prisma.investor.create({ data: { name: "Investor A", contactEmail: "investor.a@example.com" } });
  const investorB = await prisma.investor.create({ data: { name: "Investor B", contactEmail: "investor.b@example.com" } });

  const alpha = await prisma.investee.create({ data: { name: "Alpha Commodities", contactEmail: "ops@alpha.example.com" } });
  const horizon = await prisma.investee.create({ data: { name: "Horizon Trading", contactEmail: "ops@horizon.example.com" } });
  const meridian = await prisma.investee.create({ data: { name: "Meridian Minerals", contactEmail: "ops@meridian.example.com" } });

  // --- Users (one per role, two investors) ---
  const pwd = await hashPassword(PASSWORD);
  await prisma.user.createMany({
    data: [
      { name: "Prudent Admin", email: "admin@prudent.test", passwordHash: pwd, role: "PRUDENT" },
      { name: "Investor A User", email: "investor.a@prudent.test", passwordHash: pwd, role: "INVESTOR", investorId: investorA.id },
      { name: "Investor B User", email: "investor.b@prudent.test", passwordHash: pwd, role: "INVESTOR", investorId: investorB.id },
      { name: "Alpha User", email: "alpha@prudent.test", passwordHash: pwd, role: "INVESTEE", investeeId: alpha.id },
      { name: "Horizon User", email: "horizon@prudent.test", passwordHash: pwd, role: "INVESTEE", investeeId: horizon.id },
      { name: "Meridian User", email: "meridian@prudent.test", passwordHash: pwd, role: "INVESTEE", investeeId: meridian.id },
    ],
  });

  // --- Deals (transactions) ---
  const dealAlpha = await prisma.deal.create({
    data: {
      investorId: investorA.id, investeeId: alpha.id,
      reference: "PM-2026-001", commodity: "Sesame", commercialActivity: "Export procurement",
      unit: "metric tonnes", capitalDeployed: 100_000_000,
      expectedProcurementVolume: 100, actualProcurementVolume: 80, deviationThreshold: 10,
      startedOn: new Date("2026-10-01"), expectedCompletionOn: new Date("2027-01-31"),
      repayments: { create: [{ amount: 20_000_000, recordedOn: new Date("2026-11-15"), note: "First tranche" }] },
      milestones: {
        create: [
          { name: "Procurement complete", targetDate: new Date("2026-12-15"), status: "IN_PROGRESS" },
          { name: "Export shipped", targetDate: new Date("2027-01-20"), status: "PENDING" },
        ],
      },
    },
    include: { repayments: true },
  });

  await prisma.deal.create({
    data: {
      investorId: investorA.id, investeeId: horizon.id,
      reference: "PM-2026-002", commodity: "Soybeans", commercialActivity: "Domestic trading",
      unit: "metric tonnes", capitalDeployed: 50_000_000,
      expectedProcurementVolume: 200, actualProcurementVolume: 195, deviationThreshold: 10,
      startedOn: new Date("2026-11-01"), expectedCompletionOn: new Date("2027-02-28"),
      milestones: { create: [{ name: "Procurement complete", targetDate: new Date("2027-01-15"), status: "PENDING" }] },
    },
  });

  await prisma.deal.create({
    data: {
      investorId: investorB.id, investeeId: meridian.id,
      reference: "PM-2026-003", commodity: "Lithium", commercialActivity: "Mining & offtake",
      unit: "metric tonnes", capitalDeployed: 60_000_000,
      expectedProcurementVolume: 50, actualProcurementVolume: 48, deviationThreshold: 10,
      startedOn: new Date("2026-09-01"), expectedCompletionOn: new Date("2027-03-31"),
      repayments: { create: [{ amount: 10_000_000, recordedOn: new Date("2026-11-20"), note: "First tranche" }] },
      milestones: { create: [{ name: "Extraction target", targetDate: new Date("2027-02-01"), status: "IN_PROGRESS" }] },
    },
  });

  // --- Automated risk detection (raises Alpha's 20% > 10% shortfall alert) ---
  for (const d of await prisma.deal.findMany()) {
    await evaluateRisk(d.id, prisma);
  }
  const openAlerts = await prisma.riskAlert.count({ where: { status: "OPEN" } });

  // --- Commodity prices: 29 days of simulated history + today's snapshot ---
  await backfillCommodityPrices(29);
  await fetchCommodityPrices();

  // --- Report expected figures from the brief ---
  const dealsA = await prisma.deal.findMany({ where: { investorId: investorA.id }, include: { repayments: true } });
  const dealsB = await prisma.deal.findMany({ where: { investorId: investorB.id }, include: { repayments: true } });
  const exposureA = dealsA.reduce((s, d) => s + outstandingExposure(d), 0);
  const exposureB = dealsB.reduce((s, d) => s + outstandingExposure(d), 0);

  console.log("Seed complete:");
  console.log(`  Investor A exposure: ${exposureA.toLocaleString()} (expected 130,000,000)`);
  console.log(`  Investor B exposure: ${exposureB.toLocaleString()} (expected 50,000,000)`);
  console.log(`  Alpha outstanding:   ${outstandingExposure(dealAlpha).toLocaleString()} (expected 80,000,000)`);
  console.log(`  Open risk alerts:    ${openAlerts} (expected 1)`);
  console.log(`  Logins: admin@prudent.test / investor.a@prudent.test / investor.b@prudent.test / alpha@prudent.test (password: ${PASSWORD})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
