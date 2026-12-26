import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Load the repo-root .env (two levels up from apps/api/src) so both apps share it.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
// Also load a local apps/api/.env if present (does not override root values).
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-me",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  commodityApiKey: process.env.COMMODITY_API_KEY ?? "",
  // Optional: AurumRates works keyless on the free tier (50 req/day). A key only
  // raises the quota; when set it is sent as X-API-Key.
  aurumApiKey: process.env.AURUM_API_KEY ?? "",
  cloudinaryUrl: process.env.CLOUDINARY_URL ?? "",
  get isProduction() {
    return this.nodeEnv === "production";
  },
};
