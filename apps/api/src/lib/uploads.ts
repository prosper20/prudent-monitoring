import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import multer from "multer";

// Evidence attachments. In dev these are written to apps/api/uploads and served
// statically; production switches to Cloudinary (slice 17).

const here = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(here, "../../uploads");
export const UPLOAD_ROUTE = "/uploads";

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function safeName(original: string): string {
  const ext = path.extname(original).slice(0, 12);
  return `${randomUUID()}${ext}`;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, safeName(file.originalname)),
});

export const uploadEvidence = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 10 }, // 10 MB each, 10 files
});

// Public URL for a stored file (local dev).
export function evidenceUrl(filename: string): string {
  return `${UPLOAD_ROUTE}/${filename}`;
}
