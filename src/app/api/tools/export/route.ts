import { NextResponse } from "next/server";
import { canViewAnalytics, isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session.user || (!isLabUser(session.user) && !canViewAnalytics(session.user))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await prisma.toolValidation.findMany({
    orderBy: { validatedAt: "desc" },
    include: { catalogItem: true, validatedBy: true },
  });

  const header = [
    "validatedAt",
    "kind",
    "name",
    "vendor",
    "version",
    "serialNumber",
    "result",
    "notes",
    "validatedBy",
  ];
  const csv = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.validatedAt.toISOString(),
        r.catalogItem.kind,
        r.catalogItem.name,
        r.catalogItem.vendor || "",
        r.catalogItem.version || "",
        r.catalogItem.serialNumber || "",
        r.result,
        r.notes || "",
        r.validatedBy.name,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    ),
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="tool-validations.csv"',
    },
  });
}
