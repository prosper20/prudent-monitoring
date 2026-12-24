import { randomUUID } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../env.js";

// Evidence attachments. When CLOUDINARY_URL is set (production) files are uploaded
// to Cloudinary; otherwise they are written to apps/api/uploads and served
// statically for local development.

const useCloudinary = Boolean(env.cloudinaryUrl);
if (useCloudinary) cloudinary.config({ secure: true }); // reads CLOUDINARY_URL from env

const here = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(here, "../../uploads");
export const UPLOAD_ROUTE = "/uploads";

if (!useCloudinary) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function safeName(original: string): string {
  const ext = path.extname(original).slice(0, 12);
  return `${randomUUID()}${ext}`;
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, safeName(file.originalname)),
});

export const uploadEvidence = multer({
  storage: useCloudinary ? multer.memoryStorage() : diskStorage,
  limits: { fileSize: 10 * 1024 * 1024, files: 10 }, // 10 MB each, 10 files
});

function evidenceUrl(filename: string): string {
  return `${UPLOAD_ROUTE}/${filename}`;
}

export interface EvidenceInput {
  filename: string;
  url: string;
  contentType: string | null;
  byteSize: number | null;
}

function uploadToCloudinary(file: Express.Multer.File): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "prudent-monitoring/evidence", resource_type: "auto" },
      (err, result) => {
        if (err || !result) return reject(err ?? new Error("Upload failed"));
        resolve(result.secure_url);
      },
    );
    stream.end(file.buffer);
  });
}

// Turns uploaded files into persisted evidence records (Cloudinary URL in prod,
// local static URL in dev).
export async function persistEvidence(files: Express.Multer.File[]): Promise<EvidenceInput[]> {
  if (!useCloudinary) {
    return files.map((f) => ({
      filename: f.originalname,
      url: evidenceUrl(f.filename),
      contentType: f.mimetype,
      byteSize: f.size,
    }));
  }

  return Promise.all(
    files.map(async (f) => ({
      filename: f.originalname,
      url: await uploadToCloudinary(f),
      contentType: f.mimetype,
      byteSize: f.size,
    })),
  );
}
