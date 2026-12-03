import { createHash, randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

export function uploadRoot() {
  const configured = process.env.UPLOAD_DIR;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "uploads");
}

export function sha256Buffer(buf: Buffer) {
  return createHash("sha256").update(buf).digest("hex");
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
    sha256Hash: sha256Buffer(buf),
  };
}

export async function saveEvidencePhoto(
  file: File,
  caseNumber: string,
  evidenceNumber: string
) {
  const dir = path.join(
    /*turbopackIgnore: true*/ uploadRoot(),
    caseNumber,
    "evidence",
    evidenceNumber
  );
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

export function resolveEvidencePhotoPath(
  caseNumber: string,
  evidenceNumber: string,
  storedName: string
) {
  return path.join(
    /*turbopackIgnore: true*/ uploadRoot(),
    caseNumber,
    "evidence",
    evidenceNumber,
    storedName
  );
}

/** Convert UNC \\server\share\path to a file:// URL for Windows clients. */
export function uncToFileUrl(uncPath: string) {
  const trimmed = uncPath.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("file:")) return trimmed;
  if (/^[A-Za-z]:[\\/]/.test(trimmed)) {
    return `file:///${trimmed.replace(/\\/g, "/")}`;
  }
  const normalized = trimmed.replace(/^\\\\/, "").replace(/\\/g, "/");
  return `file://${normalized}`;
}
