import { EvidenceLabStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { isLabUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session.user || !isLabUser(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get("status");
  const statusFilter =
    status === "IN_LAB" || status === "RETURNED" ? (status as EvidenceLabStatus) : undefined;

  const rows = await prisma.evidence.findMany({
    where: statusFilter ? { labStatus: statusFilter } : undefined,
    orderBy: { createdAt: "desc" },
    include: { case: true, location: true },
  });

  const header = [
    "evidenceNumber",
    "caseNumber",
    "deviceType",
    "manufacturer",
    "model",
    "propertyTag",
    "serviceTag",
    "location",
    "labStatus",
    "description",
    "createdAt",
  ];
  const csv = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.evidenceNumber,
        r.case.caseNumber,
        r.deviceType,
        r.manufacturer || "",
        r.model || "",
        r.propertyTag || "",
        r.serviceTag || "",
        r.location?.name || "",
        r.labStatus,
        r.description || "",
        r.createdAt.toISOString(),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    ),
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="evidence-export.csv"',
    },
  });
}
