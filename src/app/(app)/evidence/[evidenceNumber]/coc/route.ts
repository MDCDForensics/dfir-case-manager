import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import { assertEvidenceAccess } from "@/app/actions/evidence";
import { LAB_STATUS_LABELS, labelDeviceType } from "@/lib/constants";
import { fmtDate } from "@/lib/format";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ evidenceNumber: string }> }
) {
  const { evidenceNumber } = await ctx.params;
  const decoded = decodeURIComponent(evidenceNumber);
  const access = await assertEvidenceAccess(decoded);
  if (!access || !access.isLab) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const e = access.evidence;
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

  line("Internal Chain of Custody Report", 16);
  line(`Evidence: ${e.evidenceNumber}`);
  line(`Case: ${e.case.caseNumber}`);
  line(
    `${labelDeviceType(e.deviceType)} · ${[e.manufacturer, e.model].filter(Boolean).join(" ") || "n/a"}`
  );
  line(`Property tag: ${e.propertyTag || "—"} · Service tag: ${e.serviceTag || "—"}`);
  line(
    `Locker: ${e.location?.name || "—"} · Status: ${LAB_STATUS_LABELS[e.labStatus]}`
  );
  line(`Generated: ${fmtDate(new Date())}`);
  y += 4;
  line("Internal custody log", 13);
  for (const ev of e.custodyEvents) {
    line(
      `${fmtDate(ev.eventDate)} | Object: ${ev.objectType === "IMAGE" ? "Image" : "Item"} | Released: ${ev.releasedBy} | Received: ${ev.receivedBy} | ${ev.locationPurpose}`
    );
    if (ev.notes) line(`  Notes: ${ev.notes}`, 10);
    if (ev.signatureData?.startsWith("data:image")) {
      try {
        if (y > 230) {
          doc.addPage();
          y = 16;
        }
        doc.setFontSize(10);
        doc.text("Signature:", 14, y);
        y += 2;
        doc.addImage(ev.signatureData, "PNG", 14, y, 60, 24);
        y += 28;
      } catch {
        line("  (Signature on file)", 10);
      }
    }
  }
  if (e.custodyEvents.length === 0) line("No custody movements recorded.");

  const buf = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${e.evidenceNumber}-COC.pdf"`,
    },
  });
}
