"use server";

import { EvidenceLabStatus, LookupKind, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canEditLabCase, canViewCase } from "@/lib/access";
import { audit } from "@/lib/audit";
import { evidenceNumberFor } from "@/lib/ids";
import { resolveLookupValue } from "@/lib/lookups";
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
  const newName =
    String(formData.get("newLocationName") || "").trim() ||
    String(formData.get("newLocationPurpose") || "").trim();
  const parentId = String(formData.get("newLocationParentId") || "").trim() || null;
  if (newName) {
    let storedName = newName;
    if (parentId) {
      const parent = await prisma.evidenceLocation.findUnique({ where: { id: parentId } });
      if (parent && !parent.parentId) {
        storedName = newName.includes("›") ? newName : `${parent.name} › ${newName}`;
      }
    }
    const loc = await prisma.evidenceLocation.upsert({
      where: { name: storedName },
      create: { name: storedName, parentId, active: true },
      update: { active: true, parentId },
    });
    return loc.id;
  }
  if (existingId && existingId !== "__new__") return existingId;
  return null;
}

/** Resolve hierarchical location for a COC movement (label + optional locker id). */
async function resolveMovementLocation(formData: FormData) {
  const newName = String(formData.get("newLocationPurpose") || "").trim();
  const parentId = String(formData.get("newLocationParentId") || "").trim() || null;
  if (newName) {
    let storedName = newName;
    if (parentId) {
      const parent = await prisma.evidenceLocation.findUnique({ where: { id: parentId } });
      if (!parent || parent.parentId) throw new Error("Invalid parent location category");
      storedName = newName.includes("›") ? newName : `${parent.name} › ${newName}`;
    }
    const loc = await prisma.evidenceLocation.upsert({
      where: { name: storedName },
      create: { name: storedName, parentId, active: true },
      update: { active: true, parentId },
    });
    return { locationLabel: loc.name, locationId: loc.id };
  }

  const locationId = String(formData.get("locationId") || "").trim();
  if (locationId) {
    const loc = await prisma.evidenceLocation.findUnique({ where: { id: locationId } });
    if (loc) return { locationLabel: loc.name, locationId: loc.id };
  }

  const label = String(formData.get("locationPurpose") || "").trim();
  if (!label) throw new Error("Location required");
  const byName = await prisma.evidenceLocation.findUnique({ where: { name: label } });
  if (byName) return { locationLabel: byName.name, locationId: byName.id };
  // Still record the movement text even if not in locker catalog
  return { locationLabel: label, locationId: null as string | null };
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
  const deviceType = await resolveLookupValue(
    LookupKind.DEVICE_TYPE,
    String(formData.get("deviceType") || ""),
    String(formData.get("newDeviceType") || "")
  );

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
    },
  });

  const photos = [
    ...formData.getAll("photos"),
    ...formData.getAll("photo"),
    ...formData.getAll("file"),
  ].filter((f): f is File => f instanceof File && f.size > 0);
  let photoCount = 0;
  for (const file of photos) {
    if (!file.type.startsWith("image/")) continue;
    const saved = await saveEvidencePhoto(file, caseNumber, evidence.evidenceNumber);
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
    photoCount += 1;
  }

  await audit("evidence.add", {
    userId: user.id,
    caseId: c.id,
    detail:
      photoCount > 0
        ? `${evidence.evidenceNumber} · ${photoCount} photo(s)`
        : evidence.evidenceNumber,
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
  const deviceType = await resolveLookupValue(
    LookupKind.DEVICE_TYPE,
    String(formData.get("deviceType") || evidence.deviceType),
    String(formData.get("newDeviceType") || "")
  );
  const labStatus = (String(formData.get("labStatus") || evidence.labStatus) ||
    EvidenceLabStatus.IN_LAB) as EvidenceLabStatus;

  await prisma.evidence.update({
    where: { id: evidence.id },
    data: {
      deviceType,
      manufacturer: String(formData.get("manufacturer") || "") || null,
      model: String(formData.get("model") || "") || null,
      propertyTag: String(formData.get("propertyTag") || "") || null,
      serviceTag: String(formData.get("serviceTag") || "") || null,
      locationId,
      description: String(formData.get("description") || "") || null,
      labStatus,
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
  redirect(`/evidence/${evidenceNumber}`);
}

export async function addForensicImageAction(evidenceNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");

  const selectedImageType = String(formData.get("imageType") || "").trim();
  const newImageType = String(formData.get("newImageType") || "").trim();
  const imageType =
    selectedImageType || newImageType
      ? await resolveLookupValue(LookupKind.IMAGE_TYPE, selectedImageType, newImageType)
      : null;

  await prisma.forensicImage.create({
    data: {
      evidenceId: evidence.id,
      imageName: String(formData.get("imageName") || "").trim(),
      imageDate: parseDate(formData.get("imageDate")),
      imageType,
      imageSize: String(formData.get("imageSize") || "") || null,
      imagedBy: String(formData.get("imagedBy") || "") || null,
      md5Hash: String(formData.get("md5Hash") || "") || null,
      sha256Hash: String(formData.get("sha256Hash") || "") || null,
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
  const evidence = await prisma.evidence.findUnique({
    where: { evidenceNumber },
    include: { case: true },
  });
  if (!evidence) throw new Error("Evidence not found");
  const body = String(formData.get("body") || "").trim();
  if (!body) throw new Error("Note required");

  await prisma.evidenceNote.create({
    data: {
      evidenceId: evidence.id,
      action: String(formData.get("action") || "") || null,
      body,
      createdById: user.id,
    },
  });
  await audit("evidence.note", { userId: user.id, caseId: evidence.caseId, detail: evidenceNumber });
  revalidatePath(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${evidence.case.caseNumber}`);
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

  const releasedBy = await resolveLookupValue(
    LookupKind.COC_PARTY,
    String(formData.get("releasedBy") || ""),
    String(formData.get("newReleasedBy") || "")
  );
  const receivedBy = await resolveLookupValue(
    LookupKind.COC_PARTY,
    String(formData.get("receivedBy") || ""),
    String(formData.get("newReceivedBy") || "")
  );
  const locationPurpose = await resolveLookupValue(
    LookupKind.COC_PURPOSE,
    String(formData.get("locationPurpose") || ""),
    String(formData.get("newLocationPurpose") || "")
  );

  const objectType =
    String(formData.get("objectType") || "ITEM").toUpperCase() === "IMAGE" ? "IMAGE" : "ITEM";

  await prisma.custodyEvent.create({
    data: {
      evidenceId: evidence.id,
      eventDate: parseDate(formData.get("eventDate")) || new Date(),
      objectType,
      releasedBy,
      receivedBy,
      locationPurpose,
      notes: String(formData.get("notes") || "") || null,
      signatureData,
      createdById: user.id,
    },
  });

  const returned =
    /returned/i.test(locationPurpose) ||
    String(formData.get("markReturned") || "") === "on";
  if (returned) {
    await prisma.evidence.update({
      where: { id: evidence.id },
      data: { labStatus: EvidenceLabStatus.RETURNED },
    });
  }

  await audit("evidence.custody", {
    userId: user.id,
    caseId: evidence.caseId,
    detail: evidenceNumber,
  });
  revalidatePath(`/evidence/${evidenceNumber}`);
  revalidatePath(`/cases/${evidence.case.caseNumber}`);
  revalidatePath("/evidence");
}

/** ATLAS-style bulk movement for one or more evidence items on a case. */
export async function addBulkCustodyMovementAction(caseNumber: string, formData: FormData) {
  const user = await requireUser();
  if (!canEditLabCase(user)) throw new AuthError("Forbidden");
  const c = await prisma.case.findUnique({
    where: { caseNumber },
    include: { evidence: true },
  });
  if (!c) throw new Error("Case not found");

  const ids = formData
    .getAll("evidenceId")
    .map((v) => String(v))
    .filter(Boolean);
  if (ids.length === 0) throw new Error("Select at least one evidence item");

  const allowed = new Set(c.evidence.map((e) => e.id));
  for (const id of ids) {
    if (!allowed.has(id)) throw new Error("Invalid evidence selection");
  }

  const signatureData = String(formData.get("signatureData") || "").trim();
  if (!signatureData) throw new Error("Electronic signature required");

  const releasedBy = await resolveLookupValue(
    LookupKind.COC_PARTY,
    String(formData.get("releasedBy") || ""),
    String(formData.get("newReleasedBy") || "")
  );
  const receivedBy = await resolveLookupValue(
    LookupKind.COC_PARTY,
    String(formData.get("receivedBy") || ""),
    String(formData.get("newReceivedBy") || "")
  );
  const { locationLabel, locationId } = await resolveMovementLocation(formData);
  const objectType =
    String(formData.get("objectType") || "ITEM").toUpperCase() === "IMAGE" ? "IMAGE" : "ITEM";
  const eventDate = parseDate(formData.get("eventDate")) || new Date();
  const notes = String(formData.get("notes") || "") || null;
  const returned =
    /returned/i.test(locationLabel) ||
    String(formData.get("markReturned") || "") === "on";

  for (const evidenceId of ids) {
    await prisma.custodyEvent.create({
      data: {
        evidenceId,
        eventDate,
        objectType,
        releasedBy,
        receivedBy,
        locationPurpose: locationLabel,
        notes,
        signatureData,
        createdById: user.id,
      },
    });
    await prisma.evidence.update({
      where: { id: evidenceId },
      data: {
        ...(locationId ? { locationId } : {}),
        ...(returned ? { labStatus: EvidenceLabStatus.RETURNED } : {}),
      },
    });
  }

  await audit("evidence.custody_bulk", {
    userId: user.id,
    caseId: c.id,
    detail: `${ids.length} items · ${objectType} · ${locationLabel}`,
  });
  revalidatePath(`/cases/${caseNumber}`);
  revalidatePath("/evidence");
  for (const e of c.evidence.filter((x) => ids.includes(x.id))) {
    revalidatePath(`/evidence/${e.evidenceNumber}`);
  }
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
      examinations: {
        orderBy: { examDate: "desc" },
        include: { primaryExaminer: true },
      },
      submission: true,
    },
  });
  if (!evidence || !canViewCase(user, evidence.case)) return null;
  return { user, evidence, isLab: user.role !== Role.SUBMITTER };
}
