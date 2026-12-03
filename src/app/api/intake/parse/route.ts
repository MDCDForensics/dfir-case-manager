import { NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { parseIntakeDocx } from "@/lib/intake-docx";
import { getSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "DOCX file required" }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith(".docx")) {
    return NextResponse.json({ error: "File must be a .docx Word document" }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const fields = await parseIntakeDocx(buffer);
    await audit("intake.docx_parse", {
      userId: session.user.id,
      detail: file.name,
    });
    return NextResponse.json({ fields });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to parse document" },
      { status: 400 }
    );
  }
}
