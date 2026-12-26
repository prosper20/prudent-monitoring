import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { uploadEvidence } from "../lib/uploads.js";
import {
  createTransaction,
  listParties,
  listTransactions,
  priceHistory,
  showTransaction,
} from "../controllers/transactions.js";
import {
  createReport,
  listReports,
  publishReportAction,
  showReport,
} from "../controllers/reports.js";
import { createRecommendation } from "../controllers/recommendations.js";
import { createRepayment } from "../controllers/repayments.js";
import { prudentDashboard } from "../controllers/dashboards.js";

// Prudent internal portal - full access.
export const prudentRouter = Router();

prudentRouter.use(asyncHandler(requireAuth), requireRole("PRUDENT"));

prudentRouter.get("/", asyncHandler(prudentDashboard));
prudentRouter.get("/parties", asyncHandler(listParties));
prudentRouter.get("/transactions", asyncHandler(listTransactions));
prudentRouter.post("/transactions", asyncHandler(createTransaction));
prudentRouter.get("/transactions/:id", asyncHandler(showTransaction));
prudentRouter.get("/transactions/:id/price-history", asyncHandler(priceHistory));

// Monitoring reports (drafts created here; publishing arrives in a later slice).
prudentRouter.get("/transactions/:id/reports", asyncHandler(listReports));
prudentRouter.post(
  "/transactions/:id/reports",
  uploadEvidence.array("evidence"),
  asyncHandler(createReport),
);
prudentRouter.post(
  "/transactions/:id/reports/:reportId/publish",
  asyncHandler(publishReportAction),
);
prudentRouter.get("/transactions/:id/reports/:reportId", asyncHandler(showReport));

// Risk mitigation recommendations (visible to both parties via the deal payload).
prudentRouter.post("/transactions/:id/recommendations", asyncHandler(createRecommendation));

// Repayments (reduce outstanding exposure; settling the deal completes it).
prudentRouter.post("/transactions/:id/repayments", asyncHandler(createRepayment));
