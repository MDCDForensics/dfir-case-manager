import { NextResponse } from "next/server";
import { buildIntakeTemplateDocx } from "@/lib/intake-docx";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const buf = await buildIntakeTemplateDocx();
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="DFIR-Case-Intake-Template.docx"',
    },
  });
}
