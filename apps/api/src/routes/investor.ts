import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { listTransactions, showTransaction } from "../controllers/transactions.js";

// Investor portal — read-only, scoped to the investor's own deals.
export const investorRouter = Router();

investorRouter.use(asyncHandler(requireAuth), requireRole("INVESTOR"));

investorRouter.get("/transactions", asyncHandler(listTransactions));
investorRouter.get("/transactions/:id", asyncHandler(showTransaction));
