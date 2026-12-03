"use server";

import { EvidenceType, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditLabCase, canViewCase } from "@/lib/access";
import { audit } from "@/lib/audit";
import { evidenceNumberFor } from "@/lib/ids";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRoles, requireUser } from "@/lib/session";
import { saveEvidencePhoto } from "@/lib/uploads";

function parseDate(v: FormDataEntryValue | null) {
  if (!v) return null;
  const s = String(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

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
  if (existingId && existingId !== "__new__") return existingId;
  return null;
}

export async function addEvidenceAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: { evidence: true },
  });
  if (!c) throw new Error("Case not found");

  const itemSeq = c.evidence.length + 1;
  const locationId = await resolveLocationId(formData);
  const evidence = await prisma.evidence.create({
    data: {
      caseId: c.id,
      evidenceNumber: evidenceNumberFor(caseNumber, itemSeq),
      deviceType: String(formData.get("deviceType") || "OTHER") as EvidenceType,
      manufacturer: String(formData.get("manufacturer") || "") || null,
      model: String(formData.get("model") || "") || null,
      propertyTag: String(formData.get("propertyTag") || "") || null,
      serviceTag: String(formData.get("serviceTag") || "") || null,
      locationId,
      description: String(formData.get("description") || "") || null,
      itemSeq,
    },
  });

  await audit("evidence.add", {
    userId: user.id,
    caseId: c.id,
    detail: evidence.evidenceNumber,
  });
  revalidatePath(`/cases/${caseNumber}`);
  revalidatePath("/evidence");
  redirect(`/evidence/${evidence.evidenceNumber}`);
}

export async function updateEvidenceAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");

  const locationId = await resolveLocationId(formData);
  await prisma.evidence.update({
    where: { id: evidence.id },
    data: {
      deviceType: String(formData.get("deviceType") || evidence.deviceType) as EvidenceType,
      manufacturer: String(formData.get("manufacturer") || "") || null,
      model: String(formData.get("model") || "") || null,
      propertyTag: String(formData.get("propertyTag") || "") || null,
      serviceTag: String(formData.get("serviceTag") || "") || null,
      locationId,
      description: String(formData.get("description") || "") || null,
    },
  });
  await audit("evidence.update", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: evidenceNumber,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${evidence.case.caseNumber}`);
  revalidatePath("/evidence");
}

export async function addForensicImageAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");

  await prisma.forensicImage.create({
    data: {
      evidenceId: evidence.id,
      imageName: String(formData.get("imageName") || "").trim(),
      imageDate: parseDate(formData.get("imageDate")),
      imageType: String(formData.get("imageType") || "") || null,
      imageSize: String(formData.get("imageSize") || "") || null,
      imagedBy: String(formData.get("imagedBy") || "") || null,
      imageHash: String(formData.get("imageHash") || "") || null,
      imageLocation: String(formData.get("imageLocation") || "") || null,
      createdById: user.id,
    },
  });
  await audit("forensic_image.add", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: evidenceNumber,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
}

export async function addEvidenceNoteAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({ where: { evidenceNumber } });
  if (!evidence) throw new Error("Evidence not found");
  const body = String(formData.get("body") || "").trim();
  if (!body) throw new Error("Note required");

  await prisma.evidenceNote.create({
    data: {
      evidenceId: evidence.id,
      body,
      createdById: user.id,
    },
  });
  await audit("evidence.note", { userId: user.id, caseId: evidence.caseId, detail: evidenceNumber });
  revalidatePath(`/evidence/${evidenceNumber}`);
}

export async function uploadEvidencePhotoAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("Photo required");
  const saved = await saveEvidencePhoto(file, evidence.case.caseNumber, evidenceNumber);
  await prisma.evidencePhoto.create({
    data: {
      evidenceId: evidence.id,
      filename: saved.filename,
      storedName: saved.storedName,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      caption: String(formData.get("caption") || "") || null,
      uploadedById: user.id,
    },
  });
  await audit("evidence.photo", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: saved.filename,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
}

export async function addEvidenceCustodyAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");

  const signatureData = String(formData.get("signatureData") || "").trim();
  if (!signatureData) throw new Error("Electronic signature required");

  await prisma.custodyEvent.create({
    data: {
      evidenceId: evidence.id,
      eventDate: parseDate(formData.get("eventDate")) || new Date(),
      releasedBy: String(formData.get("releasedBy") || "").trim(),
      receivedBy: String(formData.get("receivedBy") || "").trim(),
      locationPurpose: String(formData.get("locationPurpose") || "").trim(),
      notes: String(formData.get("notes") || "") || null,
      signatureData,
      createdById: user.id,
    },
  });
  await audit("evidence.custody", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: evidenceNumber,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${evidence.case.caseNumber}`);
}

export async function createEvidenceLocationAction(formData: FormData) {
  const user = await requireRoles(
    Role.EXAMINER,
    Role.SYSTEM_ADMIN,
    Role.INTAKE_ADMIN
  );
  const name = String(formData.get("name") || "").trim();
  if (!name) throw new Error("Location name required");
  await prisma.evidenceLocation.upsert({
    where: { name },
    create: { name },
    update: { active: true },
  });
  await audit("evidence_location.create", { userId: user.id, detail: name });
  revalidatePath("/evidence");
  revalidatePath("/cases");
}

export async function assertEvidenceAccess(evidenceNumber: string) {
  const user = await requireUser();
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: {
      case: true,
      location: true,
      forensicImages: { orderBy: { createdAt: "desc" } },
      photos: { orderBy: { createdAt: "desc" }, include: { uploadedBy: true } },
      notes: { orderBy: { createdAt: "desc" }, include: { createdBy: true } },
      custodyEvents: { orderBy: { eventDate: "asc" }, include: { createdBy: true } },
    },
  });
  if (!evidence || !canViewCase(user, evidence.case)) return null;
  return { user, evidence, isLab: user.role !== Role.SUBMITTER };
}
