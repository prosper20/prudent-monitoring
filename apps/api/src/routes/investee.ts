import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { listTransactions, priceHistory, showTransaction } from "../controllers/transactions.js";
import { listReports, showReport } from "../controllers/reports.js";
import { investeeDashboard } from "../controllers/dashboards.js";

// Investee portal - read-only, scoped to the investee's own business.
export const investeeRouter = Router();

investeeRouter.use(asyncHandler(requireAuth), requireRole("INVESTEE"));

investeeRouter.get("/", asyncHandler(investeeDashboard));
investeeRouter.get("/transactions", asyncHandler(listTransactions));
investeeRouter.get("/transactions/:id", asyncHandler(showTransaction));
investeeRouter.get("/transactions/:id/price-history", asyncHandler(priceHistory));

// Published monitoring reports only (drafts stay internal to Prudent).
investeeRouter.get("/transactions/:id/reports", asyncHandler(listReports));
investeeRouter.get("/transactions/:id/reports/:reportId", asyncHandler(showReport));
