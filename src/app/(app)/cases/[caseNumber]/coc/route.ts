import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import { assertCaseAccess } from "@/app/actions/cases";
import { CUSTODY_LABELS, EVIDENCE_TYPE_LABELS } from "@/lib/constants";
import { fmtDate } from "@/lib/format";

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

  line("Chain of Custody Report", 16);
  line(`Case: ${c.caseNumber}`);
  line(`Generated: ${fmtDate(new Date())}`);
  line(`Requestor: ${c.requestorName} <${c.requestorEmail}>`);
  if (c.sentByName) line(`Sent by: ${c.sentByName} on ${fmtDate(c.sentDate)}`);
  if (c.receivedByName) line(`Received by: ${c.receivedByName} on ${fmtDate(c.receivedDate)}`);
  y += 4;

  for (const e of c.evidence) {
    line(`${e.evidenceNumber} — ${EVIDENCE_TYPE_LABELS[e.type]}`, 13);
    line(
      [e.make, e.model, e.serialNumber ? `SN ${e.serialNumber}` : null, e.assetTag ? `Tag ${e.assetTag}` : null]
        .filter(Boolean)
        .join(" · ") || "No system details"
    );
    if (e.custodyEvents.length === 0) {
      line("No custody movements recorded.");
    } else {
      for (const ev of e.custodyEvents) {
        line(
          `${fmtDate(ev.createdAt)} | ${CUSTODY_LABELS[ev.eventType]} | ${ev.fromLocation || "—"} → ${ev.toLocation || "—"} | Signed: ${ev.signedByName}`
        );
        if (ev.notes) line(`  Notes: ${ev.notes}`, 10);
      }
    }
    y += 4;
  }

  const buf = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${c.caseNumber}-COC.pdf"`,
    },
  });
}
