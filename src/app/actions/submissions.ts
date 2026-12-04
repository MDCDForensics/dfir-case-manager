"use server";

import { EvidenceLabStatus, LookupKind } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditLabCase } from "@/lib/access";
import { audit } from "@/lib/audit";
import { evidenceNumberFor } from "@/lib/ids";
import { resolveLookupValue } from "@/lib/lookups";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/session";

async function resolveLocationId(formData: FormData) {
  const existingId = String(formData.get("locationId") || "");
  const newName = String(formData.get("newLocationName") || "").trim();
  if (newName) {
    const loc = await prisma.evidenceLocation.upsert({
      where: { name: newName },
      create: { name: newName },
      update: { active: true },
    });
    return loc.id;
  }
  if (existingId) return existingId;
  return null;
}

/** Create a subsequent-submission batch and optionally the first evidence item. */
export async function createSubsequentSubmissionAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: { evidence: true, submissions: true },
  });
  if (!c) throw new Error("Case not found");

  const label =
    String(formData.get("label") || "").trim() ||
    `Subsequent submission ${c.submissions.length + 1}`;
  const notes = String(formData.get("notes") || "") || null;
  const receivedAt = (() => {
    const raw = String(formData.get("receivedAt") || "");
    if (!raw) return new Date();
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  })();

  const submission = await prisma.evidenceSubmission.create({
    data: {
      caseId: c.id,
      label,
      notes,
      receivedAt,
      createdById: user.id,
    },
  });

  const deviceTypeRaw = String(formData.get("deviceType") || "").trim();
  let evidenceNumber: string | null = null;
  if (deviceTypeRaw || formData.get("newDeviceType")) {
    const itemSeq = c.evidence.length + 1;
    const deviceType = await resolveLookupValue(
      LookupKind.DEVICE_TYPE,
      deviceTypeRaw,
      String(formData.get("newDeviceType") || "")
    );
    const locationId = await resolveLocationId(formData);
    const evidence = await prisma.evidence.create({
      data: {
        caseId: c.id,
        evidenceNumber: evidenceNumberFor(caseNumber, itemSeq),
        deviceType,
        manufacturer: String(formData.get("manufacturer") || "") || null,
        model: String(formData.get("model") || "") || null,
        propertyTag: String(formData.get("propertyTag") || "") || null,
        serviceTag: String(formData.get("serviceTag") || "") || null,
        locationId,
        description: String(formData.get("description") || "") || null,
        labStatus: EvidenceLabStatus.IN_LAB,
        itemSeq,
        submissionId: submission.id,
      },
    });
    evidenceNumber = evidence.evidenceNumber;
  }

  await audit("submission.create", {
    userId: user.id,
    caseId: c.id,
    detail: `${label}${evidenceNumber ? ` · ${evidenceNumber}` : ""}`,
  });
  revalidatePath(`/cases/${caseNumber}`);
  revalidatePath("/evidence");
  if (evidenceNumber) redirect(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${caseNumber}`);
}

export async function findDuplicateIdentifiers(opts: {
  propertyTag?: string | null;
  serviceTag?: string | null;
  excludeEvidenceId?: string | null;
}) {
  const propertyTag = (opts.propertyTag || "").trim();
  const serviceTag = (opts.serviceTag || "").trim();
  if (!propertyTag && !serviceTag) return [];

  const or = [];
  if (propertyTag) or.push({ propertyTag: { equals: propertyTag, mode: "insensitive" as const } });
  if (serviceTag) or.push({ serviceTag: { equals: serviceTag, mode: "insensitive" as const } });

  return prisma.evidence.findMany({
    where: {
      OR: or,
      ...(opts.excludeEvidenceId ? { id: { not: opts.excludeEvidenceId } } : {}),
    },
    select: {
      id: true,
      evidenceNumber: true,
      propertyTag: true,
      serviceTag: true,
      case: { select: { caseNumber: true } },
    },
    take: 20,
  });
}
