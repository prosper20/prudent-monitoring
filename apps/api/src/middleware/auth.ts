import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { SESSION_COOKIE, verifySession } from "../lib/auth.js";
import { prisma } from "../db.js";

// Loads the authenticated user from the session cookie onto req.user (401 if absent/invalid).
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE];
  const payload = token ? verifySession(token) : null;
  if (!payload) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    investorId: user.investorId,
    investeeId: user.investeeId,
  };
  next();
}

// Restricts a route to one or more roles (mirrors the Rails policies).
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}
