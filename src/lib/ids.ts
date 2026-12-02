import { prisma } from "./prisma";

function yy(date = new Date()): string {
  return String(date.getFullYear()).slice(-2);
}

function pad(n: number, width = 4): string {
  return String(n).padStart(width, "0");
}

/** Allocate next CSE-YY-#### case number. */
export async function nextCaseNumber(date = new Date()): Promise<string> {
  const year = date.getFullYear();
  const seq = await prisma.$transaction(async (tx) => {
    const row = await tx.caseSequence.upsert({
      where: { year },
      create: { year, lastCaseSeq: 1 },
      update: { lastCaseSeq: { increment: 1 } },
    });
    return row.lastCaseSeq;
  });
  return `CSE-${yy(date)}-${pad(seq)}`;
}

/** Build EVD-YY-CASE####-ITEM#### from case number and item sequence. */
export function evidenceNumberFor(caseNumber: string, itemSeq: number): string {
  // CSE-26-0001 -> EVD-26-0001-0001
  const parts = caseNumber.split("-");
  if (parts.length !== 3) {
    throw new Error(`Invalid case number: ${caseNumber}`);
  }
  const [, year, caseSeq] = parts;
  return `EVD-${year}-${caseSeq}-${pad(itemSeq)}`;
}

export function casePath(caseNumber: string): string {
  return `/cases/${encodeURIComponent(caseNumber)}`;
}

export function caseUrl(caseNumber: string, baseUrl?: string): string {
  const base = (baseUrl || process.env.APP_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );
  return `${base}${casePath(caseNumber)}`;
}
