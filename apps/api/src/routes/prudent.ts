import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import {
  createTransaction,
  listTransactions,
  showTransaction,
} from "../controllers/transactions.js";

// Prudent internal portal — full access.
export const prudentRouter = Router();

prudentRouter.use(asyncHandler(requireAuth), requireRole("PRUDENT"));

prudentRouter.get("/transactions", asyncHandler(listTransactions));
prudentRouter.post("/transactions", asyncHandler(createTransaction));
prudentRouter.get("/transactions/:id", asyncHandler(showTransaction));
