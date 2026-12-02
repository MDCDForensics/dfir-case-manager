import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { canViewCase } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { resolveUploadPath } from "@/lib/uploads";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    include: { case: true },
  });
  if (!attachment || !canViewCase(session.user, attachment.case)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (
    session.user.role === Role.SUBMITTER &&
    !(attachment.submitterVisible && attachment.kind === "REPORT")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const path = resolveUploadPath(attachment.case.caseNumber, attachment.storedName);
    const data = await readFile(path);
    return new NextResponse(data, {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `inline; filename="${attachment.filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }
}
