import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { canViewCase } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { resolveEvidencePhotoPath } from "@/lib/uploads";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const photo = await prisma.evidencePhoto.findUnique({
    where: { id },
    include: { evidence: { include: { case: true } } },
  });
  if (!photo || !canViewCase(session.user, photo.evidence.case)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const path = resolveEvidencePhotoPath(
      photo.evidence.case.caseNumber,
      photo.evidence.evidenceNumber,
      photo.storedName
    );
    const data = await readFile(path);
    return new NextResponse(data, {
      headers: {
        "Content-Type": photo.mimeType,
        "Content-Disposition": `inline; filename="${photo.filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }
}
