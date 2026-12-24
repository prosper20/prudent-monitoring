import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { listTransactions, priceHistory, showTransaction } from "../controllers/transactions.js";
import { listReports, showReport } from "../controllers/reports.js";
import { investorDashboard } from "../controllers/dashboards.js";

// Investor portal — read-only, scoped to the investor's own deals.
export const investorRouter = Router();

investorRouter.use(asyncHandler(requireAuth), requireRole("INVESTOR"));

investorRouter.get("/", asyncHandler(investorDashboard));
investorRouter.get("/transactions", asyncHandler(listTransactions));
investorRouter.get("/transactions/:id", asyncHandler(showTransaction));
investorRouter.get("/transactions/:id/price-history", asyncHandler(priceHistory));

// Published monitoring reports only (drafts stay internal to Prudent).
investorRouter.get("/transactions/:id/reports", asyncHandler(listReports));
investorRouter.get("/transactions/:id/reports/:reportId", asyncHandler(showReport));
