import { NextRequest, NextResponse } from "next/server";
import { findDuplicateIdentifiers } from "@/app/actions/submissions";
import { requireUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  await requireUser();
  const sp = req.nextUrl.searchParams;
  const hits = await findDuplicateIdentifiers({
    propertyTag: sp.get("propertyTag"),
    serviceTag: sp.get("serviceTag"),
    excludeEvidenceId: sp.get("excludeEvidenceId"),
  });
  return NextResponse.json({
    duplicates: hits.map((h) => ({
      evidenceNumber: h.evidenceNumber,
      caseNumber: h.case.caseNumber,
      propertyTag: h.propertyTag,
      serviceTag: h.serviceTag,
    })),
  });
}
