import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import {
  clearSessionCookie,
  setSessionCookie,
  signSession,
  verifyPassword,
} from "../lib/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../lib/asyncHandler.js";

export const authRouter = Router();

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post("/sign_in", asyncHandler(async (req, res) => {
  const parsed = signInSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Invalid email or password" });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = signSession({
    sub: user.id,
    role: user.role,
    investorId: user.investorId,
    investeeId: user.investeeId,
  });
  setSessionCookie(res, token);

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      investorId: user.investorId,
      investeeId: user.investeeId,
    },
  });
}));

authRouter.delete("/sign_out", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", asyncHandler(requireAuth), (req, res) => {
  res.json({ user: req.user });
});
