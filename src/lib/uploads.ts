import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export function uploadRoot() {
  const configured = process.env.UPLOAD_DIR;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "uploads");
}

export async function saveUpload(file: File, caseNumber: string) {
  const dir = path.join(/*turbopackIgnore: true*/ uploadRoot(), caseNumber);
  await mkdir(dir, { recursive: true });
  const ext = path.extname(file.name) || "";
  const storedName = `${randomUUID()}${ext}`;
  const fullPath = path.join(/*turbopackIgnore: true*/ dir, storedName);
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(fullPath, buf);
  return {
    storedName,
    fullPath,
    sizeBytes: buf.length,
    mimeType: file.type || "application/octet-stream",
    filename: file.name,
  };
}

export function resolveUploadPath(caseNumber: string, storedName: string) {
  return path.join(/*turbopackIgnore: true*/ uploadRoot(), caseNumber, storedName);
}
