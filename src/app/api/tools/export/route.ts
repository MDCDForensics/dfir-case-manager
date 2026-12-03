import { NextResponse } from "next/server";
import { canViewAnalytics, isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session.user || (!isLabUser(session.user) && !canViewAnalytics(session.user))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await prisma.entityTest.findMany({
    orderBy: { testedAt: "desc" },
    include: { catalogItem: true, protocol: true, testedBy: true },
  });

  const header = [
    "testedAt",
    "kind",
    "entity",
    "vendor",
    "versionOrModel",
    "serialNumber",
    "protocol",
    "result",
    "performedWork",
    "notes",
    "testedBy",
  ];
  const csv = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.testedAt.toISOString(),
        r.catalogItem.kind,
        r.catalogItem.name,
        r.catalogItem.vendor || "",
        r.catalogItem.version || r.catalogItem.model || "",
        r.catalogItem.serialNumber || "",
        r.protocol.name,
        r.result,
        r.performedWork || "",
        r.notes || "",
        r.testedBy.name,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    ),
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="entity-test-results.csv"',
    },
  });
}
