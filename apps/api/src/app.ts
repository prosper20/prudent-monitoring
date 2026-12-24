import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./env.js";
import "./types.js";
import { authRouter } from "./routes/auth.js";
import { prudentRouter } from "./routes/prudent.js";
import { investorRouter } from "./routes/investor.js";
import { investeeRouter } from "./routes/investee.js";

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "prudent-monitoring-api" });
  });

  app.use("/auth", authRouter);
  app.use("/prudent", prudentRouter);
  app.use("/investor", investorRouter);
  app.use("/investee", investeeRouter);

  // Central JSON error handler.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
