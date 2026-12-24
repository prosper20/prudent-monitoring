import type { NextFunction, Request, Response } from "express";

// Forwards rejected promises from async route handlers to Express' error handler
// (Express 4 does not do this automatically).
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}
