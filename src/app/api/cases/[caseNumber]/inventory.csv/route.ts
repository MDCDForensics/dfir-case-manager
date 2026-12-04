import { NextRequest, NextResponse } from "next/server";
import { assertCaseAccess } from "@/app/actions/cases";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

function csvEscape(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ caseNumber: string }> }
) {
  const { caseNumber } = await ctx.params;
  const decoded = decodeURIComponent(caseNumber);
  const access = await assertCaseAccess(decoded);
  if (!access) return new NextResponse("Not found", { status: 404 });

  const evidence = await prisma.evidence.findMany({
    where: { caseId: access.case.id },
    include: {
      location: true,
      submission: true,
      custodyEvents: { orderBy: { eventDate: "desc" }, take: 1 },
      examinations: true,
    },
    orderBy: { itemSeq: "asc" },
  });

  const header = [
    "evidenceNumber",
    "deviceType",
    "manufacturer",
    "model",
    "propertyTag",
    "serviceTag",
    "locker",
    "lastCocLocation",
    "labStatus",
    "submission",
    "examCount",
  ];
  const rows = evidence.map((e) =>
    [
      e.evidenceNumber,
      labelDeviceType(e.deviceType),
      e.manufacturer || "",
      e.model || "",
      e.propertyTag || "",
      e.serviceTag || "",
      e.location?.name || "",
      e.custodyEvents[0]?.locationPurpose || "",
      LAB_STATUS_LABELS[e.labStatus],
      e.submission?.label || "Initial",
      String(e.examinations.length),
    ]
      .map((x) => csvEscape(String(x)))
      .join(",")
  );

  const body = [header.join(","), ...rows].join("\n");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${decoded}-inventory.csv"`,
    },
  });
}
