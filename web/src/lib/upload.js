import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

const MIME_MAP = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

export async function saveUploadedFile(file, subFolder, allowedExts) {
  if (!file || typeof file === "string" || !file.name) return null;
  const ext = path.extname(file.name).toLowerCase();
  if (!allowedExts.includes(ext)) {
    throw new Error(
      `Format file tidak didukung. Gunakan: ${allowedExts.join(", ")}`
    );
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > 5 * 1024 * 1024) {
    throw new Error("Ukuran file maksimal 5 MB.");
  }

  // On Vercel serverless, public/ is read-only; fall back to base64 data URL
  try {
    const uploadDir = path.join(process.cwd(), "public", "uploads", subFolder);
    await mkdir(uploadDir, { recursive: true });
    const filename = `${crypto.randomUUID()}${ext}`;
    await writeFile(path.join(uploadDir, filename), bytes);
    return `/uploads/${subFolder}/${filename}`;
  } catch {
    const mime = file.type || MIME_MAP[ext] || "application/octet-stream";
    return `data:${mime};base64,${bytes.toString("base64")}`;
  }
}
