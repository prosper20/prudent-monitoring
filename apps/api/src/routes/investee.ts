import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { listTransactions, showTransaction } from "../controllers/transactions.js";

// Investee portal — read-only, scoped to the investee's own business.
export const investeeRouter = Router();

investeeRouter.use(asyncHandler(requireAuth), requireRole("INVESTEE"));

investeeRouter.get("/transactions", asyncHandler(listTransactions));
investeeRouter.get("/transactions/:id", asyncHandler(showTransaction));
