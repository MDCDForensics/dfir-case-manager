import { execFile } from "child_process";
import { promisify } from "util";
import { mkdir, readdir, unlink, stat } from "fs/promises";
import path from "path";

const execFileAsync = promisify(execFile);

function backupRoot() {
  const configured = process.env.BACKUP_DIR;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "backups");
}

function parseDatabaseUrl(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: u.port || "5432",
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, "").split("?")[0],
  };
}

/** Create a pg_dump backup; keep the newest `keep` files. */
export async function createRollingBackup(keep = 14) {
  const root = backupRoot();
  await mkdir(root, { recursive: true });
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL not set");
  const cfg = parseDatabaseUrl(dbUrl);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `dfir-cms-${stamp}.sql`;
  const outPath = path.join(/*turbopackIgnore: true*/ root, filename);

  await execFileAsync(
    "pg_dump",
    ["-h", cfg.host, "-p", cfg.port, "-U", cfg.user, "-d", cfg.database, "-f", outPath],
    { env: { ...process.env, PGPASSWORD: cfg.password } }
  );

  const files = (await readdir(/*turbopackIgnore: true*/ root))
    .filter((f) => f.startsWith("dfir-cms-") && f.endsWith(".sql"))
    .sort();
  while (files.length > keep) {
    const oldest = files.shift()!;
    await unlink(path.join(/*turbopackIgnore: true*/ root, oldest));
  }

  const info = await stat(/*turbopackIgnore: true*/ outPath);
  return { filename, sizeBytes: info.size, path: outPath };
}

export async function listBackups() {
  const root = backupRoot();
  try {
    const files = await readdir(/*turbopackIgnore: true*/ root);
    const rows = await Promise.all(
      files
        .filter((f) => f.endsWith(".sql"))
        .map(async (filename) => {
          const s = await stat(path.join(/*turbopackIgnore: true*/ root, filename));
          return { filename, sizeBytes: s.size, mtime: s.mtime };
        })
    );
    return rows.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
  } catch {
    return [];
  }
}

/** Restore a previously created SQL dump. Replaces current database contents. */
export async function restoreBackup(filename: string) {
  if (!/^dfir-cms-[\w.-]+\.sql$/.test(filename)) {
    throw new Error("Invalid backup filename");
  }
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("DATABASE_URL not set");
  const cfg = parseDatabaseUrl(dbUrl);
  const fullPath = path.join(/*turbopackIgnore: true*/ backupRoot(), filename);
  await stat(/*turbopackIgnore: true*/ fullPath);

  await execFileAsync(
    "psql",
    ["-h", cfg.host, "-p", cfg.port, "-U", cfg.user, "-d", cfg.database, "-f", fullPath],
    { env: { ...process.env, PGPASSWORD: cfg.password } }
  );
  return { filename };
}
