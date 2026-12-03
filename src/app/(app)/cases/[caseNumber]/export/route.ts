import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import { assertCaseAccess } from "@/app/actions/cases";
import { CASE_TYPE_LABELS, EVIDENCE_TYPE_LABELS, STATUS_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ caseNumber: string }> }
) {
  const { caseNumber } = await ctx.params;
  const decoded = decodeURIComponent(caseNumber);
  const access = await assertCaseAccess(decoded);
  if (!access || !access.isLab) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const c = access.case;
  const evidence = await prisma.evidence.findMany({
    where: { caseId: c.id },
    orderBy: { itemSeq: "asc" },
    include: {
      location: true,
      forensicImages: true,
      custodyEvents: { orderBy: { eventDate: "asc" } },
      notes: { include: { createdBy: true }, orderBy: { createdAt: "asc" } },
    },
  });

  const doc = new jsPDF();
  let y = 16;
  const line = (text: string, size = 11) => {
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, 180);
    doc.text(lines, 14, y);
    y += lines.length * (size * 0.45) + 4;
    if (y > 280) {
      doc.addPage();
      y = 16;
    }
  };

  line("DFIR Case Export", 16);
  line(`Case: ${c.caseNumber}`);
  line(`Type: ${CASE_TYPE_LABELS[c.caseType]} · Status: ${STATUS_LABELS[c.status]}`);
  line(`Requestor: ${c.requestorName} <${c.requestorEmail}>`);
  line(`Organization: ${c.organization || "—"} / ${c.division || "—"}`);
  line(`Subject: ${c.subjectName || "—"} (${c.subjectEmployeeId || "n/a"})`);
  line(`Synopsis: ${c.synopsis}`);
  if (c.questions) line(`Questions: ${c.questions}`);
  line(`Generated: ${fmtDate(new Date())}`);
  y += 4;

  for (const e of evidence) {
    line(`${e.evidenceNumber}`, 14);
    line(
      `${EVIDENCE_TYPE_LABELS[e.deviceType]} · ${[e.manufacturer, e.model].filter(Boolean).join(" ") || "n/a"}`
    );
    line(
      `Property: ${e.propertyTag || "—"} · Service: ${e.serviceTag || "—"} · Locker: ${e.location?.name || "—"}`
    );
    for (const img of e.forensicImages) {
      line(
        `Image: ${img.imageName} · ${img.imageType || ""} · ${img.imageSize || ""} · hash ${img.imageHash || "—"}`
      );
      if (img.imageLocation) line(`  Path: ${img.imageLocation}`, 10);
    }
    for (const n of e.notes) {
      line(`Note (${fmtDate(n.createdAt)} / ${n.createdBy.name}): ${n.body}`, 10);
    }
    line("Custody:", 12);
    if (e.custodyEvents.length === 0) line("  None recorded", 10);
    for (const ev of e.custodyEvents) {
      line(
        `  ${fmtDate(ev.eventDate)} | ${ev.releasedBy} → ${ev.receivedBy} | ${ev.locationPurpose}`,
        10
      );
      if (ev.notes) line(`    ${ev.notes}`, 9);
    }
    y += 3;
  }

  if (evidence.length === 0) line("No evidence items on this case.");

  const buf = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${c.caseNumber}-export.pdf"`,
    },
  });
}
