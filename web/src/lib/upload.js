import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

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

  const uploadDir = path.join(process.cwd(), "public", "uploads", subFolder);
  await mkdir(uploadDir, { recursive: true });
  const filename = `${crypto.randomUUID()}${ext}`;
  await writeFile(path.join(uploadDir, filename), bytes);
  return `/uploads/${subFolder}/${filename}`;
}
