import { NextRequest, NextResponse } from "next/server";
import { CaseStatus } from "@prisma/client";
import { jsPDF } from "jspdf";
import { canViewAnalytics } from "@/lib/access";
import { STATUS_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session.user || !canViewAnalytics(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const to = searchParams.get("to") ? new Date(searchParams.get("to")!) : new Date();
  const from = searchParams.get("from")
    ? new Date(searchParams.get("from")!)
    : new Date(to.getFullYear(), to.getMonth() - 3, to.getDate());

  const [openNow, closedInRange, openedInRange, byStatus] = await Promise.all([
    prisma.case.count({ where: { status: { not: CaseStatus.CLOSED } } }),
    prisma.case.count({
      where: { status: CaseStatus.CLOSED, closedAt: { gte: from, lte: to } },
    }),
    prisma.case.count({ where: { createdAt: { gte: from, lte: to } } }),
    prisma.case.groupBy({ by: ["status"], _count: true }),
  ]);

  const doc = new jsPDF();
  let y = 20;
  const write = (t: string, size = 12) => {
    doc.setFontSize(size);
    doc.text(t, 14, y);
    y += size * 0.6 + 4;
  };

  write("DFIR Case Manager — Analytics Report", 16);
  write(`Generated: ${fmtDate(new Date())}`);
  write(`Range: ${from.toLocaleDateString()} – ${to.toLocaleDateString()}`);
  y += 4;
  write(`Currently open: ${openNow}`);
  write(`Opened in range: ${openedInRange}`);
  write(`Closed in range: ${closedInRange}`);
  y += 4;
  write("Current caseload by status:", 13);
  for (const row of byStatus) {
    write(`  ${STATUS_LABELS[row.status]}: ${row._count}`);
  }

  const buf = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="dfir-analytics.pdf"',
    },
  });
}
