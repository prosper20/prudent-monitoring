import type { Role } from "@prisma/client";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  investorId: number | null;
  investeeId: number | null;
}

// Attach the authenticated user to Express requests.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
